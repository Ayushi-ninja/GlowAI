export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  tags: string[];
  read_time: number;
  published_at: string;
  author: string;
  seo_title: string;
  seo_description: string;
};

export type BlogCategory = {
  name: string;
  slug: string;
  count: number;
};

export const BLOG_SEED_POSTS: BlogPost[] = [
  {
    id: '1',
    title: 'Complete Guide to Skincare for Indian Skin Types',
    slug: 'complete-guide-skincare-indian-skin-types',
    excerpt: 'Understanding your Indian skin type is the first step to an effective skincare routine. Learn about the unique characteristics of Indian skin and how to care for it.',
    content: `
      <h2>Understanding Indian Skin Types</h2>
      <p>Indian skin has unique characteristics that require specialized care. From the tropical climate to genetic factors, understanding your skin type is crucial for effective skincare.</p>
      
      <h3>Common Indian Skin Types</h3>
      <ul>
        <li><strong>Oily Skin:</strong> Common in humid climates, prone to acne and shine</li>
        <li><strong>Combination Skin:</strong> Oily T-zone with normal cheeks</li>
        <li><strong>Dry Skin:</strong> Common in winter months, needs extra hydration</li>
        <li><strong>Sensitive Skin:</strong> Prone to irritation and allergies</li>
      </ul>
      
      <h3>Best Practices for Indian Skin</h3>
      <p>1. Use gentle, pH-balanced cleansers<br/>
      2. Incorporate natural ingredients like turmeric and neem<br/>
      3. Always use SPF 50+ sunscreen<br/>
      4. Stay hydrated and maintain a healthy diet</p>
    `,
    category: 'Skincare Basics',
    tags: ['Indian Skin', 'Skin Types', 'Skincare Tips', 'Natural Ingredients'],
    read_time: 8,
    published_at: '2024-01-15T10:00:00Z',
    author: 'Dr. Priya Sharma',
    seo_title: 'Complete Guide to Skincare for Indian Skin Types | GlowAI',
    seo_description: 'Learn about Indian skin types and the best skincare practices. Expert tips for oily, dry, combination, and sensitive Indian skin.'
  },
  {
    id: '2',
    title: '10 Best Budget-Friendly Skincare Products in India',
    slug: 'best-budget-skincare-products-india',
    excerpt: 'Discover amazing skincare products that won\'t break the bank. We\'ve curated the best affordable options for Indian skin under ₹500.',
    content: `
      <h2>Skincare on a Budget</h2>
      <p>Glowing skin doesn't have to be expensive. Here are the best budget-friendly skincare products available in India.</p>
      
      <h3>Face Cleansers Under ₹200</h3>
      <ul>
        <li>Cetaphil Gentle Skin Cleanser - ₹345</li>
        <li>Himalaya Purifying Neem Face Wash - ₹140</li>
        <li>Mamaearth Vitamin C Face Wash - ₹199</li>
      </ul>
      
      <h3>Moisturizers Under ₹300</h3>
      <ul>
        <li>Nivea Soft Moisturizing Cream - ₹180</li>
        <li>Vaseline Intensive Care - ₹160</li>
        <li>Lakme Peach Milk Moisturizer - ₹220</li>
      </ul>
    `,
    category: 'Product Reviews',
    tags: ['Budget Skincare', 'Affordable', 'Product Reviews', 'Indian Brands'],
    read_time: 6,
    published_at: '2024-01-20T14:30:00Z',
    author: 'Anjali Kumar',
    seo_title: '10 Best Budget-Friendly Skincare Products in India Under ₹500 | GlowAI',
    seo_description: 'Best affordable skincare products in India. Top budget-friendly cleansers, moisturizers, and serums for Indian skin.'
  },
  {
    id: '3',
    title: 'Monsoon Skincare: How to Protect Your Skin During Rainy Season',
    slug: 'monsoon-skincare-tips-india',
    excerpt: 'Monsoon brings unique skincare challenges. Learn how to protect your skin from humidity, fungal infections, and breakouts during the rainy season.',
    content: `
      <h2>Monsoon Skincare Challenges</h2>
      <p>The rainy season brings high humidity and fungal growth risks. Here's how to keep your skin healthy and glowing.</p>
      
      <h3>Essential Monsoon Skincare Tips</h3>
      <ol>
        <li>Use lightweight, non-greasy moisturizers</li>
        <li>Incorporate antifungal ingredients like tea tree oil</li>
        <li>Keep skin dry and clean</li>
        <li>Use water-resistant sunscreen</li>
        <li>Exfoliate gently twice a week</li>
      </ol>
      
      <h3>Best Products for Monsoon</h3>
      <ul>
        <li>Neem face wash for antibacterial properties</li>
        <li>Clay masks to control oil</li>
        <li>Lightweight gel moisturizers</li>
      </ul>
    `,
    category: 'Seasonal Care',
    tags: ['Monsoon', 'Rainy Season', 'Humidity', 'Skincare Tips'],
    read_time: 7,
    published_at: '2024-06-01T09:00:00Z',
    author: 'Dr. Rohit Patel',
    seo_title: 'Monsoon Skincare Tips: Protect Your Skin During Rainy Season | GlowAI',
    seo_description: 'Essential skincare tips for monsoon season in India. How to protect skin from humidity and fungal infections during rains.'
  },
  {
    id: '4',
    title: 'Traditional Indian Ingredients for Glowing Skin',
    slug: 'traditional-indian-skincare-ingredients',
    excerpt: 'Discover the power of traditional Indian skincare ingredients like turmeric, neem, sandalwood, and aloe vera. Natural remedies for beautiful skin.',
    content: `
      <h2>Ancient Indian Beauty Secrets</h2>
      <p>Indian traditional ingredients have been used for centuries for their amazing skincare benefits.</p>
      
      <h3>Turmeric (Haldi)</h3>
      <p>Anti-inflammatory and brightening properties. Perfect for treating acne and achieving glowing skin.</p>
      
      <h3>Neem</h3>
      <p>Antibacterial and antifungal properties. Excellent for treating acne and skin infections.</p>
      
      <h3>Sandalwood (Chandan)</h3>
      <p>Cooling and soothing properties. Great for reducing inflammation and achieving even skin tone.</p>
      
      <h3>How to Use Traditional Ingredients</h3>
      <ul>
        <li>Turmeric face masks with honey</li>
        <li>Neem water as a toner</li>
        <li>Sandalwood paste for face packs</li>
        <li>Aloe vera gel for moisturizing</li>
      </ul>
    `,
    category: 'Natural Remedies',
    tags: ['Traditional', 'Natural Ingredients', 'Turmeric', 'Neem', 'Sandalwood'],
    read_time: 9,
    published_at: '2024-01-25T11:00:00Z',
    author: 'Sofia Khan',
    seo_title: 'Traditional Indian Skincare Ingredients for Glowing Skin | GlowAI',
    seo_description: 'Discover traditional Indian skincare ingredients like turmeric, neem, sandalwood. Natural remedies for beautiful, glowing skin.'
  },
  {
    id: '5',
    title: 'How to Build a Skincare Routine for Beginners',
    slug: 'beginner-skincare-routine-guide',
    excerpt: 'New to skincare? This complete guide will help you build a simple yet effective skincare routine. Learn the basics of cleansing, toning, and moisturizing.',
    content: `
      <h2>Skincare Routine Basics</h2>
      <p>Starting a skincare routine can be overwhelming. Here's a simple guide for beginners.</p>
      
      <h3>Step 1: Cleansing</h3>
      <p>The foundation of any skincare routine. Use a gentle cleanser suitable for your skin type.</p>
      
      <h3>Step 2: Toning (Optional)</h3>
      <p>Balances pH levels and removes any remaining impurities.</p>
      
      <h3>Step 3: Moisturizing</h3>
      <p>Hydrates and protects your skin throughout the day.</p>
      
      <h3>Step 4: Sun Protection</h3>
      <p>The most important step for preventing premature aging and skin damage.</p>
      
      <h3>Sample Morning Routine</h3>
      <ol>
        <li>Gentle cleanser</li>
        <li>Toner (optional)</li>
        <li>Moisturizer</li>
        <li>Sunscreen SPF 50+</li>
      </ol>
      
      <h3>Sample Evening Routine</h3>
      <ol>
        <li>Oil cleanser (if wearing makeup)</li>
        <li>Regular cleanser</li>
        <li>Treatment serum</li>
        <li>Moisturizer</li>
      </ol>
    `,
    category: 'Skincare Basics',
    tags: ['Beginner', 'Skincare Routine', 'Cleansing', 'Moisturizing', 'Sunscreen'],
    read_time: 10,
    published_at: '2024-01-10T15:00:00Z',
    author: 'Neha Reddy',
    seo_title: 'How to Build a Skincare Routine for Beginners | GlowAI',
    seo_description: 'Complete guide to building a skincare routine for beginners. Learn cleansing, toning, moisturizing, and sun protection basics.'
  }
];

export const BLOG_CATEGORIES: BlogCategory[] = [
  { name: 'Skincare Basics', slug: 'skincare-basics', count: 15 },
  { name: 'Product Reviews', slug: 'product-reviews', count: 23 },
  { name: 'Natural Remedies', slug: 'natural-remedies', count: 18 },
  { name: 'Seasonal Care', slug: 'seasonal-care', count: 12 },
  { name: 'Anti-Aging', slug: 'anti-aging', count: 20 },
  { name: 'Acne Treatment', slug: 'acne-treatment', count: 16 },
  { name: 'Hair Care', slug: 'hair-care', count: 14 },
  { name: 'Men\'s Grooming', slug: 'mens-grooming', count: 11 },
  { name: 'DIY Recipes', slug: 'diy-recipes', count: 22 },
  { name: 'Ingredient Science', slug: 'ingredient-science', count: 17 }
];
