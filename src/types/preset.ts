// Preset type for story generation scenarios
export interface Preset {
  id: string;
  name: string;
  description?: string;
  rawInput: string;
  mode?: 'single' | 'compare';
  models?: string[];
  files?: string[];
}

// Seed presets for login/authentication eval scenarios
export const PRESETS: Preset[] = [
  // === HIGH QUALITY PRESETS ===
  {
    id: 'high-quality',
    name: 'High - Customer Login',
    description: 'Clear scope, actors, constraints, and acceptance expectations. Expected outcome: PASS DoR.',
    rawInput: `We are building a web-based customer portal for registered users.

Primary goal:
Allow users to securely authenticate and access a personalized dashboard.

Context:
- Users already have accounts created by an admin
- Authentication is email + password
- The system must follow basic security best practices

Functional requirements:
- User can log in using email and password
- Credentials are validated against securely stored hashes
- Successful login redirects the user to their dashboard
- Invalid credentials display a clear, user-friendly error message
- Session expires automatically after a period of inactivity

Non-functional requirements:
- Login should complete within 2 seconds under normal conditions
- Errors must not expose sensitive information

Out of scope:
- Password reset
- Multi-factor authentication

Target users:
- Internal and external customers with existing accounts`,
    mode: 'single',
    models: ['openai:gpt-5-nano'],
  },
  {
    id: 'high-fail-dor',
    name: 'High - Refund Request (Fail DoR)',
    description: 'Sounds sophisticated but lacks testable criteria, clear actors, and measurable outcomes. Expected outcome: FAIL DoR.',
    rawInput: `We need a comprehensive refund management solution that provides a seamless and intuitive experience for handling all types of returns and refunds across the platform.

The system should be smart enough to handle various refund scenarios automatically and ensure customer satisfaction while protecting the business from fraud.

Key expectations:
- The refund process should feel effortless and modern
- It should integrate well with our existing infrastructure
- Everything should be handled securely and efficiently
- The solution should be scalable and future-proof
- Customer experience should be best-in-class

Make sure it covers edge cases and works reliably under all conditions.`,
    mode: 'single',
    models: ['openai:gpt-5-nano'],
  },

  // === MEDIUM QUALITY PRESETS ===
  {
    id: 'medium-pass',
    name: 'Medium - Customer Login',
    description: 'Moderate detail with some gaps but enough substance to pass. Expected outcome: PASS DoR.',
    rawInput: `Users need to be able to log into the system and see their dashboard.

They should use an email and password to sign in.
If something goes wrong, the system should show an error.
Once logged in, they should be able to access protected areas.

Make sure the login works securely and doesn't take too long.`,
    mode: 'single',
    models: ['openai:gpt-5-nano'],
  },
  {
    id: 'medium-fail-dor-notifications',
    name: 'Medium - Notifications (Fail DoR)',
    description: 'Moderately vague notification input with no testable criteria. Expected outcome: FAIL DoR.',
    rawInput: `Set up notifications for the app so users get updates about important things happening in the system.

The notifications should be timely and relevant. Users shouldn't feel overwhelmed but also shouldn't miss anything critical.

It should work across different channels and feel natural to the user experience.`,
    mode: 'single',
    models: ['openai:gpt-5-nano'],
  },

  // === LOW QUALITY PRESETS ===
  {
    id: 'low-pass',
    name: 'Low - Notifications',
    description: 'Brief but contains enough actionable detail to pass. Expected outcome: PASS DoR.',
    rawInput: `Add email notifications when a user's order status changes.

Send an email for: order confirmed, order shipped, order delivered.
Each email should include the order number and current status.`,
    mode: 'single',
    models: ['openai:gpt-5-nano'],
  },
  {
    id: 'low-fail-dor',
    name: 'Low - Customer Login (Fail DoR)',
    description: 'Minimal login input with almost no detail. Expected outcome: FAIL DoR.',
    rawInput: `Build a login feature for users.

It should work well and be secure.`,
    mode: 'single',
    models: ['openai:gpt-5-nano'],
  },

  // === COMPARE PRESETS ===
  {
    id: 'compare_login_high',
    name: 'Compare - Login (High)',
    description: 'Side-by-side comparison using high-quality login input to demonstrate model differences.',
    rawInput: `Implement a secure customer login experience for a web application.

Users must authenticate using email and password.

The system should validate credentials, handle errors clearly, and protect user accounts from misuse.

Include clear success and failure states.`,
    mode: 'compare',
    models: ['openai:gpt-5-nano', 'google:gemini-2.5-flash-lite'],
  },
  {
    id: 'compare_login_medium',
    name: 'Compare - Login (Medium)',
    description: 'Side-by-side comparison using medium-quality login input to demonstrate model differences.',
    rawInput: `We need login functionality for users.

They should be able to sign in and get access to their account.

Make sure errors are handled.`,
    mode: 'compare',
    models: ['openai:gpt-5-nano', 'google:gemini-2.5-flash-lite'],
  },
  {
    id: 'compare_login_low',
    name: 'Compare - Login (Low) (Fail DoR)',
    description: 'Side-by-side comparison using low-quality login input to demonstrate model differences and eval contrast.',
    rawInput: `Users need to log in.`,
    mode: 'compare',
    models: ['openai:gpt-5-nano', 'google:gemini-2.5-flash-lite'],
  },
];
