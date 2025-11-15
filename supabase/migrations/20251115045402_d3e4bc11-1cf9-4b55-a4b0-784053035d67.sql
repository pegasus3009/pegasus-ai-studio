-- Make quota_package_id nullable for backward compatibility
ALTER TABLE payment_transactions 
ALTER COLUMN quota_package_id DROP NOT NULL;

-- Add new credit_package_id column that references credit_packages table
ALTER TABLE payment_transactions
ADD COLUMN IF NOT EXISTS credit_package_id uuid REFERENCES credit_packages(id);