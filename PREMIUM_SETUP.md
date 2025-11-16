# Premium Subscription System Setup

This document explains how the premium subscription system works and how to configure it.

## Features

### Premium Subscription Benefits
- **20 credits per day** (auto-refreshed daily)
- **No advertisements**
- **Access to VIP trend templates**
- **Advanced Transform modes** (Mode 1 & Mode 2)
- **Detailed prompt customization**
- **Priority support**

### Subscription Plans
The system supports three subscription plans defined in the `subscription_plans` table:
- **Free**: 0đ/month - 5 images/day, basic features
- **Premium Monthly**: 249,000đ/month ($9.99/month) - 20 credits/day, all features
- **Premium Yearly**: 2,490,000đ/year ($99.99/year) - 20 credits/day, all features, save 17%

## Database Structure

### Tables

#### subscription_plans
Stores available subscription plans with their features and pricing.
```sql
- id (uuid)
- name (text) - unique identifier (e.g., 'premium_monthly')
- display_name (text) - shown to users
- price_usd (numeric)
- price_vnd (numeric)
- daily_credits (integer) - credits granted daily
- features (jsonb) - array of feature descriptions
- is_active (boolean)
- display_order (integer)
```

#### subscriptions
Stores user subscription status (already exists).
```sql
- user_id (uuid)
- plan (text) - references subscription_plans.name
- status (text) - 'active', 'cancelled', 'expired'
- current_period_end (timestamptz)
```

#### trend_templates
Enhanced with VIP support.
```sql
- is_vip (boolean) - marks templates as premium-only
```

### Functions

#### grant_daily_premium_credits()
Database function that:
1. Finds all active premium users
2. Checks if they haven't claimed today
3. Records the claim in `daily_free_credits`
4. Adds 20 credits via `add_credits()` function

This function should be called daily via cron job.

## Daily Credit Refresh Setup

### Option 1: Supabase Cron (Recommended)
If using Supabase hosted platform, you can use their built-in cron jobs:

1. Add to `supabase/config.toml`:
```toml
[[schedules]]
enabled = true
name = "grant-daily-premium-credits"
schedule = "0 0 * * *"  # Daily at midnight UTC
function = "grant-daily-credits"
```

2. The Edge Function `grant-daily-credits` will be automatically called daily.

### Option 2: External Cron Service
Use an external cron service (e.g., cron-job.org, EasyCron, or your own server):

1. Set up a secret for authentication:
```bash
# In Supabase dashboard: Project Settings > Edge Functions > Secrets
CRON_SECRET=your-secure-random-string
```

2. Configure the cron job to call:
```bash
curl -X POST https://your-project.supabase.co/functions/v1/grant-daily-credits \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

Schedule: Daily at 00:00 GMT+7 (17:00 UTC)

### Option 3: GitHub Actions
Create `.github/workflows/daily-credits.yml`:
```yaml
name: Grant Daily Premium Credits
on:
  schedule:
    - cron: '0 17 * * *'  # Daily at 00:00 GMT+7
  workflow_dispatch:  # Allow manual trigger

jobs:
  grant-credits:
    runs-on: ubuntu-latest
    steps:
      - name: Call Edge Function
        run: |
          curl -X POST ${{ secrets.SUPABASE_URL }}/functions/v1/grant-daily-credits \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}"
```

## Payment Integration

The premium subscription uses the existing payment infrastructure:

### Supported Payment Methods
1. **Bank Transfer (QR Code)** - Vietnam only
2. **VNPay** - Vietnam only  
3. **Cryptocurrency** - International
4. **Credit Card** - International (via payment gateway)

### Payment Flow
1. User selects a subscription plan on `/premium`
2. System creates a `payment_transaction` record with `transaction_type: 'subscription'`
3. User completes payment via chosen method
4. Upon successful payment:
   - Transaction status updated to 'completed'
   - User's `subscriptions` record updated to premium plan
   - Subscription `status` set to 'active'
   - `current_period_end` set based on plan duration

## Admin Management

Administrators can:
- **View all subscription plans** in the admin panel
- **Create custom subscription plans** with different pricing/features
- **Mark trend templates as VIP** (visible only to premium users)
- **Manually grant subscriptions** to users
- **View subscription revenue analytics**

### Creating VIP Trend Templates
1. Go to Admin > Trends
2. Create or edit a trend template
3. Check the "VIP" checkbox
4. VIP templates will only show for admin and premium users

## User Experience

### Free Users
- See basic trend templates
- Limited to 5 images/day
- No access to Transform mode selection
- No prompt customization
- See premium upgrade prompts in the Trends library

### Premium Users
- Access to all trend templates including VIP ones
- 20 credits granted automatically every day at midnight
- VIP badge displayed on premium templates
- Full access to Transform modes
- Full prompt customization
- No advertisements

## Testing

### Test the Daily Credit System
```bash
# Manually trigger the edge function
curl -X POST https://your-project.supabase.co/functions/v1/grant-daily-credits \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

### Test Premium Features
1. Create a test user
2. Manually set their subscription:
```sql
UPDATE subscriptions 
SET plan = 'premium_monthly', 
    status = 'active',
    current_period_end = now() + interval '1 month'
WHERE user_id = 'test-user-id';
```
3. Verify they can access VIP templates and premium features

## Monitoring

### Check Daily Credit Grants
```sql
-- View today's credit grants
SELECT 
  dfc.user_id,
  dfc.credits_claimed,
  dfc.claim_date,
  s.plan
FROM daily_free_credits dfc
JOIN subscriptions s ON s.user_id = dfc.user_id
WHERE dfc.claim_date = CURRENT_DATE
ORDER BY dfc.created_at DESC;
```

### Check Active Premium Users
```sql
SELECT 
  COUNT(*) as active_premium_users,
  plan
FROM subscriptions
WHERE status = 'active' AND plan != 'free'
GROUP BY plan;
```

## Troubleshooting

### Credits Not Being Granted
1. Check if the cron job is running:
   - Look at Edge Function logs in Supabase dashboard
   - Verify cron schedule is correct

2. Check database function:
```sql
-- Manually run the function
SELECT grant_daily_premium_credits();
```

3. Verify user subscription status:
```sql
SELECT * FROM subscriptions WHERE user_id = 'user-id';
```

### VIP Templates Not Showing
1. Check if user is premium:
```sql
SELECT plan, status FROM subscriptions WHERE user_id = 'user-id';
```

2. Check if templates are marked as VIP:
```sql
SELECT id, title, is_vip FROM trend_templates WHERE is_active = true;
```

## Security Considerations

1. **Edge Function Authorization**: Only the service role key or cron secret can trigger daily credit grants
2. **RLS Policies**: All tables have proper Row Level Security policies
3. **Payment Verification**: All payment transactions are verified before granting subscriptions
4. **Subscription Status**: System checks both `plan` and `status` to determine premium access

## Future Enhancements

Potential improvements:
- Auto-renewal system for subscriptions
- Webhook integration for payment providers
- Subscription pause/resume functionality
- Usage analytics for premium features
- Referral bonuses for premium subscriptions
- Annual billing discounts
- Team/family plans
