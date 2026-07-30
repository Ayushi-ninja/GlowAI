import Razorpay from 'razorpay';
import crypto from 'crypto';
import { getEnv } from '@/lib/env';

interface SubscriptionPlan {
  id: string;
  name: string;
  amount: number; // in paise (1 INR = 100 paise)
  currency: string;
  period: 'monthly' | 'yearly';
  features: string[];
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'pro_monthly',
    name: 'Glow Pro Monthly',
    amount: 19900, // ₹199 in paise
    currency: 'INR',
    period: 'monthly',
    features: [
      'Unlimited AI routine generations',
      'Skin photo progress tracker',
      'Advanced ingredient scanner',
      'Unlimited community posts',
      'Ad-free experience',
      'Priority support',
      'Early access to new features'
    ]
  },
  {
    id: 'pro_yearly',
    name: 'Glow Pro Yearly',
    amount: 149900, // ₹1499 in paise
    currency: 'INR',
    period: 'yearly',
    features: [
      'Everything in Monthly plan',
      'Save 37% compared to monthly',
      'Exclusive dermatologist Q&A access',
      'Advanced skin analytics',
      'Personalized product recommendations',
      'Priority feature requests'
    ]
  }
];

export class RazorpayService {
  private static instance: Razorpay;

  static getInstance(): Razorpay {
    if (!RazorpayService.instance) {
      const env = getEnv();
      if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
        throw new Error('Razorpay credentials not configured');
      }
      
      RazorpayService.instance = new Razorpay({
        key_id: env.RAZORPAY_KEY_ID,
        key_secret: env.RAZORPAY_KEY_SECRET,
      });
    }
    return RazorpayService.instance;
  }

  static async createSubscription(
    planId: string,
    customerId: string,
    customerEmail: string
  ): Promise<{
    subscriptionId: string;
    shortUrl: string;
  }> {
    try {
      const razorpay = RazorpayService.getInstance();
      const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId);
      
      if (!plan) {
        throw new Error('Invalid plan ID');
      }

      const subscription = await razorpay.subscriptions.create({
        plan_id: planId,
        customer_notify: 1,
        quantity: 1,
        total_count: plan.period === 'monthly' ? 12 : 1,
        notes: {
          customer_id: customerId,
          customer_email: customerEmail,
          plan_name: plan.name,
        },
      }) as unknown as { id: string; short_url: string };

      return {
        subscriptionId: subscription.id,
        shortUrl: subscription.short_url,
      };
    } catch (error) {
      console.error('Error creating Razorpay subscription:', error);
      throw new Error('Failed to create subscription');
    }
  }

  static async createCustomer(
    name: string,
    email: string,
    phone?: string
  ): Promise<{
    customerId: string;
  }> {
    try {
      const razorpay = RazorpayService.getInstance();

      const customer = await razorpay.customers.create({
        name,
        email,
        contact: phone,
        fail_existing: 0,
        notes: {
          created_at: new Date().toISOString(),
        },
      });

      return {
        customerId: customer.id,
      };
    } catch (error) {
      console.error('Error creating Razorpay customer:', error);
      throw new Error('Failed to create customer');
    }
  }

  static async cancelSubscription(subscriptionId: string): Promise<void> {
    try {
      const razorpay = RazorpayService.getInstance();

      // 1 = cancel at end of billing cycle, 0 = cancel immediately
      await razorpay.subscriptions.cancel(subscriptionId, 1);
    } catch (error) {
      console.error('Error cancelling Razorpay subscription:', error);
      throw new Error('Failed to cancel subscription');
    }
  }

  static async getSubscriptionDetails(subscriptionId: string): Promise<unknown> {
    try {
      const razorpay = RazorpayService.getInstance();

      const subscription = await razorpay.subscriptions.fetch(subscriptionId);
      return subscription;
    } catch (error) {
      console.error('Error fetching Razorpay subscription:', error);
      throw new Error('Failed to fetch subscription details');
    }
  }

  static verifyWebhookSignature(
    webhookBody: string,
    webhookSignature: string,
    webhookSecret: string
  ): boolean {
    try {
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(webhookBody)
        .digest('hex');

      return expectedSignature === webhookSignature;
    } catch (error) {
      console.error('Error verifying webhook signature:', error);
      return false;
    }
  }

  static parseWebhookEvent(webhookBody: Record<string, unknown>): {
    event: string;
    payload: unknown;
  } {
    try {
      return {
        event: String(webhookBody.event ?? ""),
        payload: webhookBody.payload,
      };
    } catch (error) {
      console.error('Error parsing webhook event:', error);
      throw new Error('Invalid webhook payload');
    }
  }
}

export interface PaymentResponse {
  success: boolean;
  subscriptionId?: string;
  shortUrl?: string;
  error?: string;
}

export async function initiateProSubscription(
  planId: string,
  userId: string,
  userEmail: string,
  userName: string,
  userPhone?: string
): Promise<PaymentResponse> {
  try {
    // Create or get customer
    let customerId: string;
    try {
      const customer = await RazorpayService.createCustomer(userName, userEmail, userPhone);
      customerId = customer.customerId;
    } catch {
      // Customer might already exist, try to get existing customer
      customerId = userId; // Fallback to user ID
    }

    // Create subscription
    const subscription = await RazorpayService.createSubscription(planId, customerId, userEmail);

    return {
      success: true,
      subscriptionId: subscription.subscriptionId,
      shortUrl: subscription.shortUrl,
    };
  } catch (error) {
    console.error('Error initiating Pro subscription:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to initiate subscription',
    };
  }
}

export interface CheckoutOrderResponse {
  success: boolean;
  orderId?: string;
  amount?: number;
  currency?: string;
  keyId?: string;
  planId?: string;
  planName?: string;
  error?: string;
}

/** One-time Razorpay order — works without pre-created subscription plan IDs. */
export async function createProCheckoutOrder(
  planId: string,
  userId: string,
  userEmail: string
): Promise<CheckoutOrderResponse> {
  try {
    const env = getEnv();
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      return { success: false, error: "Razorpay is not configured" };
    }

    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
    if (!plan) {
      return { success: false, error: "Invalid plan ID" };
    }

    const razorpay = RazorpayService.getInstance();
    const order = (await razorpay.orders.create({
      amount: plan.amount,
      currency: plan.currency,
      receipt: `glowpro_${userId.slice(0, 8)}_${Date.now()}`.slice(0, 40),
      notes: {
        user_id: userId,
        user_email: userEmail,
        plan_id: planId,
        plan_name: plan.name,
      },
    })) as { id: string; amount: number; currency: string };

    return {
      success: true,
      orderId: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId: env.RAZORPAY_KEY_ID,
      planId,
      planName: plan.name,
    };
  } catch (error) {
    console.error("Error creating Pro checkout order:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create payment order",
    };
  }
}

export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const env = getEnv();
  if (!env.RAZORPAY_KEY_SECRET) return false;
  const expected = crypto
    .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return expected === signature;
}
