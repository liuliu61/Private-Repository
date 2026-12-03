-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(36) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `display_name` VARCHAR(100) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `email` VARCHAR(100) NULL,
    `department_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `theme_pref` VARCHAR(20) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `data_scope` VARCHAR(20) NOT NULL DEFAULT 'ALL',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `roles_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(100) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `menu_code` VARCHAR(50) NULL,
    `action_type` VARCHAR(20) NOT NULL DEFAULT 'VIEW',
    `parent_id` VARCHAR(36) NULL,
    `sort` INTEGER NOT NULL DEFAULT 0,
    `description` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `permissions_code_key`(`code`),
    INDEX `permissions_menu_code_idx`(`menu_code`),
    INDEX `permissions_parent_id_idx`(`parent_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `user_id` VARCHAR(36) NOT NULL,
    `role_id` VARCHAR(36) NOT NULL,

    PRIMARY KEY (`user_id`, `role_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permissions` (
    `role_id` VARCHAR(36) NOT NULL,
    `permission_id` VARCHAR(36) NOT NULL,

    PRIMARY KEY (`role_id`, `permission_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `accounts` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `account_code` VARCHAR(50) NOT NULL,
    `account_type` ENUM('BANK', 'CASH', 'RECEIVABLE', 'CUSTOMER_PREPAY', 'REBATE_COST', 'REBATE_PAYABLE', 'REVENUE', 'COST') NOT NULL,
    `normal_balance` ENUM('DEBIT', 'CREDIT') NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'CNY',
    `account_category` VARCHAR(20) NULL,
    `bank_card_no` VARCHAR(64) NULL,
    `opening_balance` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `current_balance` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `status` ENUM('ACTIVE', 'DISABLED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `organization_id` VARCHAR(36) NULL,

    UNIQUE INDEX `accounts_account_code_key`(`account_code`),
    INDEX `accounts_account_type_idx`(`account_type`),
    INDEX `accounts_status_idx`(`status`),
    INDEX `accounts_organization_id_idx`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vouchers` (
    `id` VARCHAR(36) NOT NULL,
    `voucher_no` VARCHAR(50) NOT NULL,
    `voucher_date` DATE NOT NULL,
    `summary` VARCHAR(255) NOT NULL,
    `status` ENUM('DRAFT', 'POSTED', 'VOIDED') NOT NULL DEFAULT 'DRAFT',
    `created_by` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `vouchers_voucher_no_key`(`voucher_no`),
    INDEX `vouchers_voucher_date_idx`(`voucher_date`),
    INDEX `vouchers_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher_entries` (
    `id` VARCHAR(36) NOT NULL,
    `voucher_id` VARCHAR(36) NOT NULL,
    `account_id` VARCHAR(36) NOT NULL,
    `debit_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `credit_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `summary` VARCHAR(255) NULL,
    `sequence` INTEGER NOT NULL,

    INDEX `voucher_entries_account_id_idx`(`account_id`),
    UNIQUE INDEX `voucher_entries_voucher_id_sequence_key`(`voucher_id`, `sequence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transactions` (
    `id` VARCHAR(36) NOT NULL,
    `transaction_no` VARCHAR(50) NOT NULL,
    `account_id` VARCHAR(36) NULL,
    `supplier_account_id` VARCHAR(36) NULL,
    `business_type` ENUM('RECEIPT', 'CUSTOMER_PAYMENT', 'CUSTOMER_REFUND', 'RECHARGE', 'DEDUCTION', 'SUPPLIER_PAYMENT', 'REFUND', 'REBATE', 'ADJUSTMENT', 'PAYMENT_POSTING', 'OTHER') NOT NULL,
    `business_no` VARCHAR(100) NOT NULL,
    `change_amount` DECIMAL(20, 2) NOT NULL,
    `balance_before` DECIMAL(20, 2) NOT NULL,
    `balance_after` DECIMAL(20, 2) NOT NULL,
    `occurred_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `operator_id` VARCHAR(36) NOT NULL,
    `remark` VARCHAR(255) NULL,
    `voucher_id` VARCHAR(36) NULL,
    `amount` DECIMAL(20, 2) NULL,
    `transaction_type` ENUM('DEBIT', 'CREDIT') NULL,
    `adjustment_id` VARCHAR(36) NULL,

    UNIQUE INDEX `transactions_transaction_no_key`(`transaction_no`),
    UNIQUE INDEX `transactions_adjustment_id_key`(`adjustment_id`),
    INDEX `transactions_account_id_occurred_at_idx`(`account_id`, `occurred_at`),
    INDEX `transactions_business_type_occurred_at_idx`(`business_type`, `occurred_at`),
    INDEX `transactions_business_no_idx`(`business_no`),
    INDEX `transactions_operator_id_idx`(`operator_id`),
    INDEX `transactions_supplier_account_id_occurred_at_idx`(`supplier_account_id`, `occurred_at`),
    INDEX `transactions_voucher_id_idx`(`voucher_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customers` (
    `id` VARCHAR(36) NOT NULL,
    `customer_code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `full_name` VARCHAR(100) NULL,
    `sales_person` VARCHAR(50) NULL,
    `contact` VARCHAR(100) NULL,
    `phone` VARCHAR(50) NULL,
    `department_id` VARCHAR(36) NULL,
    `agent_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `customers_customer_code_key`(`customer_code`),
    INDEX `customers_status_idx`(`status`),
    INDEX `customers_agent_id_status_idx`(`agent_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rebate_rules` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `rule_type` ENUM('FIXED_ADD', 'PRIVATE_DIVIDE') NOT NULL,
    `rate` DECIMAL(10, 4) NOT NULL,
    `calculation_mode` ENUM('ADD', 'DIVIDE', 'CASH_TO_CREDIT', 'CREDIT_TO_CASH') NULL,
    `effective_from` DATE NOT NULL,
    `effective_to` DATE NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `rebate_rules_rule_type_status_idx`(`rule_type`, `status`),
    INDEX `rebate_rules_effective_from_effective_to_idx`(`effective_from`, `effective_to`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_rebate_policies` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `customer_id` VARCHAR(36) NULL,
    `ad_subject_id` VARCHAR(36) NULL,
    `ad_account_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `created_by` VARCHAR(36) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `customer_rebate_policies_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `customer_rebate_policies_ad_subject_id_status_idx`(`ad_subject_id`, `status`),
    INDEX `customer_rebate_policies_ad_account_id_status_idx`(`ad_account_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_rebate_policy_versions` (
    `id` VARCHAR(36) NOT NULL,
    `policy_id` VARCHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `rebate_type` ENUM('FIXED_ADD', 'PRIVATE_DIVIDE') NOT NULL,
    `rate` DECIMAL(10, 4) NOT NULL,
    `calculation_mode` ENUM('ADD', 'DIVIDE', 'CASH_TO_CREDIT', 'CREDIT_TO_CASH') NULL,
    `effective_from` DATETIME(3) NOT NULL,
    `effective_to` DATETIME(3) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `created_by` VARCHAR(36) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `customer_rebate_policy_versions_effective_from_effective_to__idx`(`effective_from`, `effective_to`, `status`),
    UNIQUE INDEX `customer_rebate_policy_versions_policy_id_version_key`(`policy_id`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `supplier_rebate_policies` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `supplier_id` VARCHAR(36) NULL,
    `platform` ENUM('DOUYIN', 'KUAISHOU', 'XIAOHONGSHU', 'TENCENT', 'OTHER') NULL,
    `ad_subject_id` VARCHAR(36) NULL,
    `ad_account_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `created_by` VARCHAR(36) NULL,
    `updated_by` VARCHAR(36) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `supplier_rebate_policies_supplier_id_platform_status_idx`(`supplier_id`, `platform`, `status`),
    INDEX `supplier_rebate_policies_ad_subject_id_status_idx`(`ad_subject_id`, `status`),
    INDEX `supplier_rebate_policies_ad_account_id_status_idx`(`ad_account_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `supplier_rebate_policy_versions` (
    `id` VARCHAR(36) NOT NULL,
    `policy_id` VARCHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `rebate_type` ENUM('FIXED_ADD', 'PRIVATE_DIVIDE') NOT NULL,
    `rate` DECIMAL(10, 4) NOT NULL,
    `calculation_mode` ENUM('ADD', 'DIVIDE', 'CASH_TO_CREDIT', 'CREDIT_TO_CASH') NULL,
    `settlement_type` ENUM('REBATE_ON_BASE', 'PAYMENT_AFTER_REBATE', 'CREDIT_AFTER_REBATE', 'FIXED_PRICE', 'OTHER') NULL,
    `effective_from` DATETIME(3) NOT NULL,
    `effective_to` DATETIME(3) NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `created_by` VARCHAR(36) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `supplier_rebate_policy_versions_effective_from_effective_to__idx`(`effective_from`, `effective_to`, `status`),
    UNIQUE INDEX `supplier_rebate_policy_versions_policy_id_version_key`(`policy_id`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rebate_records` (
    `id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `rebate_rule_id` VARCHAR(36) NOT NULL,
    `account_id` VARCHAR(36) NULL,
    `source_amount` DECIMAL(20, 2) NOT NULL,
    `rebate_rate` DECIMAL(10, 4) NOT NULL,
    `payment_amount` DECIMAL(20, 2) NOT NULL,
    `rebate_amount` DECIMAL(20, 2) NOT NULL,
    `credit_amount` DECIMAL(20, 2) NOT NULL,
    `calculation_mode` ENUM('ADD', 'DIVIDE', 'CASH_TO_CREDIT', 'CREDIT_TO_CASH') NOT NULL,
    `status` ENUM('CALCULATING', 'PENDING_CONFIRMATION', 'CONFIRMED', 'SETTLED', 'CANCELLED') NOT NULL DEFAULT 'CALCULATING',
    `source_document_no` VARCHAR(100) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_by` VARCHAR(36) NOT NULL,
    `confirmed_at` DATETIME(3) NULL,
    `confirmed_by` VARCHAR(36) NULL,

    INDEX `rebate_records_customer_id_created_at_idx`(`customer_id`, `created_at`),
    INDEX `rebate_records_rebate_rule_id_idx`(`rebate_rule_id`),
    INDEX `rebate_records_account_id_idx`(`account_id`),
    INDEX `rebate_records_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `organizations` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `type` ENUM('PLATFORM', 'PRIMARY_AGENT', 'SECONDARY_AGENT') NOT NULL,
    `parent_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `organizations_code_key`(`code`),
    INDEX `organizations_parent_id_idx`(`parent_id`),
    INDEX `organizations_type_status_idx`(`type`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sourcing_settings` (
    `id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `use_customer_wallet` BOOLEAN NOT NULL DEFAULT false,
    `updated_by` VARCHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sourcing_settings_organization_id_key`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_organizations` (
    `user_id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,

    PRIMARY KEY (`user_id`, `organization_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reconciliations` (
    `id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NULL,
    `account_id` VARCHAR(36) NULL,
    `promotion_account_id` VARCHAR(36) NULL,
    `period_start` DATETIME(3) NOT NULL,
    `period_end` DATETIME(3) NOT NULL,
    `opening_balance` DECIMAL(20, 2) NOT NULL,
    `income_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `expense_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `refund_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `adjustment_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `calculated_balance` DECIMAL(20, 2) NULL,
    `system_balance` DECIMAL(20, 2) NULL,
    `total_receipt` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `total_rebate` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `total_expense` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `total_refund` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `total_adjustment` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `system_closing_balance` DECIMAL(20, 2) NOT NULL,
    `actual_closing_balance` DECIMAL(20, 2) NULL,
    `difference` DECIMAL(20, 2) NULL,
    `profit_anomaly_count` INTEGER NOT NULL DEFAULT 0,
    `profit_anomalies` JSON NULL,
    `status` ENUM('DRAFT', 'CHECKING', 'PASSED', 'FAILED', 'CONFIRMED', 'COMPLETED', 'HAS_DIFFERENCE') NOT NULL DEFAULT 'DRAFT',
    `created_by` VARCHAR(36) NOT NULL,
    `confirmed_by` VARCHAR(36) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `completed_by` VARCHAR(36) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `reconciliations_organization_id_status_period_start_period_e_idx`(`organization_id`, `status`, `period_start`, `period_end`),
    INDEX `reconciliations_promotion_account_id_period_start_period_end_idx`(`promotion_account_id`, `period_start`, `period_end`),
    INDEX `reconciliations_period_start_period_end_idx`(`period_start`, `period_end`),
    UNIQUE INDEX `reconciliations_account_id_period_start_period_end_key`(`account_id`, `period_start`, `period_end`),
    UNIQUE INDEX `reconciliations_promotion_account_id_period_start_period_end_key`(`promotion_account_id`, `period_start`, `period_end`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `channels` (
    `id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `code` VARCHAR(50) NULL,
    `platform` VARCHAR(50) NULL,
    `default_cost_rebate_public` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `default_cost_rebate_private` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `is_pinned` BOOLEAN NOT NULL DEFAULT false,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `channels_organization_id_status_idx`(`organization_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `suppliers` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `platform` ENUM('DOUYIN', 'KUAISHOU', 'XIAOHONGSHU', 'TENCENT', 'OTHER') NOT NULL,
    `contact_name` VARCHAR(100) NULL,
    `contact_phone` VARCHAR(50) NULL,
    `organization_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `suppliers_organization_id_status_idx`(`organization_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `supplier_accounts` (
    `id` VARCHAR(36) NOT NULL,
    `supplier_id` VARCHAR(36) NOT NULL,
    `account_name` VARCHAR(100) NOT NULL,
    `account_type` ENUM('BANK', 'CASH', 'OTHER') NOT NULL,
    `currency` ENUM('CNY', 'ACCOUNT_CREDIT') NOT NULL DEFAULT 'CNY',
    `current_balance` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `status` ENUM('ACTIVE', 'DISABLED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `supplier_accounts_supplier_id_status_idx`(`supplier_id`, `status`),
    INDEX `supplier_accounts_currency_status_idx`(`currency`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `promotion_accounts` (
    `id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `owner_type` ENUM('CUSTOMER', 'SUPPLIER') NOT NULL,
    `owner_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NULL,
    `supplier_id` VARCHAR(36) NULL,
    `account_name` VARCHAR(100) NOT NULL,
    `platform` VARCHAR(50) NULL,
    `platform_account_id` VARCHAR(100) NULL,
    `account_category` VARCHAR(50) NULL,
    `channel_name` VARCHAR(100) NULL,
    `label` ENUM('GROUP_BUY', 'LEADS') NULL DEFAULT 'GROUP_BUY',
    `channel_id` VARCHAR(36) NULL,
    `customer_rebate_public` DECIMAL(5, 2) NULL,
    `customer_rebate_private` DECIMAL(5, 2) NULL,
    `unit` ENUM('ACCOUNT_CREDIT') NOT NULL DEFAULT 'ACCOUNT_CREDIT',
    `current_balance` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `status` ENUM('ACTIVE', 'DISABLED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `promotion_accounts_organization_id_status_idx`(`organization_id`, `status`),
    INDEX `promotion_accounts_owner_type_owner_id_status_idx`(`owner_type`, `owner_id`, `status`),
    INDEX `promotion_accounts_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `promotion_accounts_supplier_id_status_idx`(`supplier_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `promotion_transactions` (
    `id` VARCHAR(36) NOT NULL,
    `transaction_no` VARCHAR(50) NOT NULL,
    `promotion_account_id` VARCHAR(36) NOT NULL,
    `unit` ENUM('ACCOUNT_CREDIT') NOT NULL DEFAULT 'ACCOUNT_CREDIT',
    `business_type` ENUM('CUSTOMER_CREDIT', 'SUPPLIER_CREDIT', 'ADJUSTMENT', 'REFUND', 'OTHER') NOT NULL,
    `business_no` VARCHAR(100) NOT NULL,
    `change_amount` DECIMAL(20, 2) NOT NULL,
    `balance_before` DECIMAL(20, 2) NOT NULL,
    `balance_after` DECIMAL(20, 2) NOT NULL,
    `occurred_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `operator_id` VARCHAR(36) NOT NULL,
    `adjustment_id` VARCHAR(36) NULL,
    `remark` VARCHAR(255) NULL,
    `customer_rebate` DECIMAL(5, 2) NULL,
    `cost_rebate` DECIMAL(5, 2) NULL,
    `remit_amount` DECIMAL(20, 2) NULL,
    `additional_fee` DECIMAL(20, 2) NULL,
    `operate_fee` DECIMAL(20, 2) NULL,
    `profit` DECIMAL(20, 2) NULL,
    `account_category` VARCHAR(50) NULL,
    `channel_name` VARCHAR(100) NULL,
    `payment_nature` VARCHAR(20) NULL,

    UNIQUE INDEX `promotion_transactions_transaction_no_key`(`transaction_no`),
    UNIQUE INDEX `promotion_transactions_adjustment_id_key`(`adjustment_id`),
    INDEX `promotion_transactions_promotion_account_id_occurred_at_idx`(`promotion_account_id`, `occurred_at`),
    INDEX `promotion_transactions_business_type_occurred_at_idx`(`business_type`, `occurred_at`),
    INDEX `promotion_transactions_business_no_idx`(`business_no`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `financial_adjustments` (
    `id` VARCHAR(36) NOT NULL,
    `adjustment_no` VARCHAR(50) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `account_id` VARCHAR(36) NULL,
    `promotion_account_id` VARCHAR(36) NULL,
    `account_type` ENUM('CNY', 'ACCOUNT_CREDIT') NOT NULL,
    `type` ENUM('INCOME', 'EXPENSE') NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `status` ENUM('DRAFT', 'APPROVED', 'REJECTED', 'EXECUTED') NOT NULL DEFAULT 'DRAFT',
    `created_by` VARCHAR(36) NOT NULL,
    `approved_by` VARCHAR(36) NULL,
    `executed_by` VARCHAR(36) NULL,
    `approved_at` DATETIME(3) NULL,
    `executed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `financial_adjustments_adjustment_no_key`(`adjustment_no`),
    INDEX `financial_adjustments_organization_id_status_created_at_idx`(`organization_id`, `status`, `created_at`),
    INDEX `financial_adjustments_account_id_status_idx`(`account_id`, `status`),
    INDEX `financial_adjustments_promotion_account_id_status_idx`(`promotion_account_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_wallets` (
    `id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `wallet_name` VARCHAR(100) NOT NULL,
    `wallet_type` ENUM('FINANCE_V', 'EXTERNAL_PROCUREMENT') NOT NULL DEFAULT 'FINANCE_V',
    `unit` ENUM('CNY', 'ACCOUNT_CREDIT') NOT NULL DEFAULT 'ACCOUNT_CREDIT',
    `cash_balance` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `cash_balance_public` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `cash_balance_private` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `group_balance` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `credit_limit` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `credit_used` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `advance_outstanding` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `status` ENUM('ACTIVE', 'DISABLED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `customer_wallets_organization_id_status_idx`(`organization_id`, `status`),
    INDEX `customer_wallets_unit_status_idx`(`unit`, `status`),
    INDEX `customer_wallets_customer_id_organization_id_wallet_type_idx`(`customer_id`, `organization_id`, `wallet_type`),
    INDEX `customer_wallets_advance_outstanding_idx`(`advance_outstanding`),
    UNIQUE INDEX `customer_wallets_customer_id_wallet_type_key`(`customer_id`, `wallet_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_wallet_transactions` (
    `id` VARCHAR(36) NOT NULL,
    `transaction_no` VARCHAR(60) NOT NULL,
    `wallet_id` VARCHAR(36) NOT NULL,
    `unit` ENUM('CNY', 'ACCOUNT_CREDIT') NOT NULL DEFAULT 'ACCOUNT_CREDIT',
    `business_type` ENUM('OPENING_BALANCE', 'ADJUSTMENT_RED', 'ADJUSTMENT_BLUE', 'MANUAL_ADJUSTMENT', 'RECEIVE_POSTING', 'RECEIVE_REFUND', 'PROMOTION_ACCOUNT_CREDIT', 'PROMOTION_ACCOUNT_REFUND', 'ADVANCE_REPAY', 'ADVANCE_WAIVE', 'CREDIT_UPDATE') NOT NULL,
    `business_no` VARCHAR(100) NULL,
    `change_amount` DECIMAL(20, 2) NOT NULL,
    `balance_before` DECIMAL(20, 2) NOT NULL,
    `balance_after` DECIMAL(20, 2) NOT NULL,
    `fund_type` ENUM('PUBLIC', 'PRIVATE') NOT NULL DEFAULT 'PRIVATE',
    `operator_id` VARCHAR(36) NOT NULL,
    `occurred_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `remark` VARCHAR(255) NULL,
    `idempotency_key` VARCHAR(100) NULL,

    UNIQUE INDEX `customer_wallet_transactions_transaction_no_key`(`transaction_no`),
    UNIQUE INDEX `customer_wallet_transactions_idempotency_key_key`(`idempotency_key`),
    INDEX `customer_wallet_transactions_wallet_id_occurred_at_idx`(`wallet_id`, `occurred_at`),
    INDEX `customer_wallet_transactions_business_type_occurred_at_idx`(`business_type`, `occurred_at`),
    INDEX `customer_wallet_transactions_business_no_idx`(`business_no`),
    INDEX `customer_wallet_transactions_operator_id_idx`(`operator_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_transactions` (
    `id` VARCHAR(36) NOT NULL,
    `transaction_no` VARCHAR(60) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `account_id` VARCHAR(36) NOT NULL,
    `occurred_at` DATETIME(3) NOT NULL,
    `booked_at` DATETIME(3) NULL,
    `direction` ENUM('INCOME', 'EXPENSE') NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'CNY',
    `counterparty_name` VARCHAR(120) NULL,
    `counterparty_account` VARCHAR(120) NULL,
    `summary` VARCHAR(255) NULL,
    `remark` VARCHAR(255) NULL,
    `source` VARCHAR(50) NOT NULL,
    `external_transaction_id` VARCHAR(150) NULL,
    `status` ENUM('CONFIRMING', 'UNPROCESSED', 'MATCHED', 'RECEIPT_CREATED', 'RECEIPT_CONFIRMED', 'IGNORED') NOT NULL DEFAULT 'UNPROCESSED',
    `matched_customer_id` VARCHAR(36) NULL,
    `matched_purchase_order_id` VARCHAR(36) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bank_transactions_transaction_no_key`(`transaction_no`),
    INDEX `bank_transactions_organization_id_occurred_at_status_idx`(`organization_id`, `occurred_at`, `status`),
    INDEX `bank_transactions_account_id_occurred_at_idx`(`account_id`, `occurred_at`),
    INDEX `bank_transactions_direction_status_idx`(`direction`, `status`),
    INDEX `bank_transactions_counterparty_name_idx`(`counterparty_name`),
    UNIQUE INDEX `bank_transactions_account_id_external_transaction_id_key`(`account_id`, `external_transaction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receive_records` (
    `id` VARCHAR(36) NOT NULL,
    `receive_no` VARCHAR(60) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NULL,
    `purchase_order_id` VARCHAR(36) NULL,
    `account_id` VARCHAR(36) NOT NULL,
    `bank_transaction_id` VARCHAR(36) NULL,
    `payer_name` VARCHAR(120) NULL,
    `screenshot_path` VARCHAR(255) NULL,
    `screenshot_url` VARCHAR(255) NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `posted_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `refunded_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `service_fee_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `wallet_credit_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `invoice_eligible_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `un_billing_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `billing_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `billed_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `invoice_status` ENUM('UNISSUED', 'PARTIAL', 'ISSUED') NOT NULL DEFAULT 'UNISSUED',
    `currency` CHAR(3) NOT NULL DEFAULT 'CNY',
    `received_at` DATETIME(3) NOT NULL,
    `status` ENUM('PENDING_MATCH', 'PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'PENDING_MATCH',
    `transaction_id` VARCHAR(36) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `confirmed_by` VARCHAR(36) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `receive_records_receive_no_key`(`receive_no`),
    UNIQUE INDEX `receive_records_bank_transaction_id_key`(`bank_transaction_id`),
    UNIQUE INDEX `receive_records_transaction_id_key`(`transaction_id`),
    INDEX `receive_records_organization_id_status_received_at_idx`(`organization_id`, `status`, `received_at`),
    INDEX `receive_records_customer_id_received_at_idx`(`customer_id`, `received_at`),
    INDEX `receive_records_purchase_order_id_idx`(`purchase_order_id`),
    INDEX `receive_records_account_id_received_at_idx`(`account_id`, `received_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receive_postings` (
    `id` VARCHAR(36) NOT NULL,
    `posting_no` VARCHAR(60) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `receive_record_id` VARCHAR(36) NOT NULL,
    `customerId` VARCHAR(36) NOT NULL,
    `payment_amount` DECIMAL(20, 2) NOT NULL,
    `refund_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `service_fee_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `wallet_credit_amount` DECIMAL(20, 2) NOT NULL,
    `invoice_eligible_amount` DECIMAL(20, 2) NOT NULL,
    `status` ENUM('POSTED', 'REVERSED') NOT NULL DEFAULT 'POSTED',
    `created_by` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `remark` VARCHAR(255) NULL,

    UNIQUE INDEX `receive_postings_posting_no_key`(`posting_no`),
    INDEX `receive_postings_organization_id_created_at_idx`(`organization_id`, `created_at`),
    INDEX `receive_postings_receive_record_id_created_at_idx`(`receive_record_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receive_record_details` (
    `id` VARCHAR(36) NOT NULL,
    `receive_record_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `type` ENUM('PUBLIC', 'PRIVATE') NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `receive_record_details_receive_record_id_type_idx`(`receive_record_id`, `type`),
    INDEX `receive_record_details_customer_id_type_created_at_idx`(`customer_id`, `type`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_invoice_profiles` (
    `id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `title_name` VARCHAR(150) NOT NULL,
    `taxpayer_code` VARCHAR(100) NULL,
    `address` VARCHAR(255) NULL,
    `phone` VARCHAR(50) NULL,
    `bank_name` VARCHAR(150) NULL,
    `bank_account` VARCHAR(100) NULL,
    `default_invoice_content` VARCHAR(255) NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `customer_invoice_profiles_customer_id_enabled_idx`(`customer_id`, `enabled`),
    INDEX `customer_invoice_profiles_customer_id_is_default_idx`(`customer_id`, `is_default`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_tasks` (
    `id` VARCHAR(36) NOT NULL,
    `task_no` VARCHAR(60) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `receive_record_detail_id` VARCHAR(36) NULL,
    `invoice_profile_id` VARCHAR(36) NULL,
    `public_amount` DECIMAL(20, 2) NOT NULL,
    `invoice_amount` DECIMAL(20, 2) NOT NULL,
    `payer_name` VARCHAR(120) NULL,
    `payer_account` VARCHAR(120) NULL,
    `title_name` VARCHAR(150) NULL,
    `taxpayer_code` VARCHAR(100) NULL,
    `address` VARCHAR(255) NULL,
    `phone` VARCHAR(50) NULL,
    `bank_name` VARCHAR(150) NULL,
    `bank_account` VARCHAR(100) NULL,
    `invoice_content` VARCHAR(255) NULL,
    `remark` VARCHAR(255) NULL,
    `status` ENUM('PENDING', 'REVIEWING', 'APPROVED', 'REJECTED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `created_by` VARCHAR(36) NOT NULL,
    `submitted_at` DATETIME(3) NULL,
    `reviewed_by` VARCHAR(36) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `approval_remark` VARCHAR(255) NULL,
    `reject_reason` VARCHAR(255) NULL,
    `completed_by` VARCHAR(36) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `invoice_tasks_task_no_key`(`task_no`),
    UNIQUE INDEX `invoice_tasks_receive_record_detail_id_key`(`receive_record_detail_id`),
    INDEX `invoice_tasks_organization_id_status_created_at_idx`(`organization_id`, `status`, `created_at`),
    INDEX `invoice_tasks_customer_id_status_created_at_idx`(`customer_id`, `status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receive_service_fees` (
    `id` VARCHAR(36) NOT NULL,
    `receive_record_id` VARCHAR(36) NOT NULL,
    `business_type` VARCHAR(50) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `remark` VARCHAR(255) NULL,
    `operator_id` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `receive_service_fees_receive_record_id_created_at_idx`(`receive_record_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` VARCHAR(36) NOT NULL,
    `invoice_no` VARCHAR(60) NOT NULL,
    `invoice_number` VARCHAR(100) NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `purchase_order_id` VARCHAR(36) NULL,
    `receive_record_id` VARCHAR(36) NULL,
    `account_id` VARCHAR(36) NULL,
    `business_no` VARCHAR(100) NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'CNY',
    `invoice_date` DATETIME(3) NULL,
    `invoice_type` VARCHAR(50) NULL,
    `invoice_title` VARCHAR(150) NULL,
    `tax_number` VARCHAR(100) NULL,
    `invoice_content` VARCHAR(255) NULL,
    `issuing_entity` VARCHAR(150) NULL,
    `contract_no` VARCHAR(100) NULL,
    `invoice_nature` VARCHAR(50) NULL,
    `red_flush_status` VARCHAR(30) NULL,
    `recipient_email` VARCHAR(150) NULL,
    `status` ENUM('DRAFT', 'PROCESSING', 'REVIEWING', 'APPROVED', 'REJECTED', 'ISSUED', 'VOIDED') NOT NULL DEFAULT 'DRAFT',
    `client_request_id` VARCHAR(100) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `submitted_at` DATETIME(3) NULL,
    `reviewed_by` VARCHAR(36) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `approval_remark` VARCHAR(255) NULL,
    `reject_reason` VARCHAR(255) NULL,
    `approved_amount` DECIMAL(20, 2) NULL,
    `confirmed_by` VARCHAR(36) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `voided_by` VARCHAR(36) NULL,
    `voided_at` DATETIME(3) NULL,
    `void_reason` VARCHAR(255) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `invoices_invoice_no_key`(`invoice_no`),
    UNIQUE INDEX `invoices_invoice_number_key`(`invoice_number`),
    UNIQUE INDEX `invoices_client_request_id_key`(`client_request_id`),
    INDEX `invoices_organization_id_status_created_at_idx`(`organization_id`, `status`, `created_at`),
    INDEX `invoices_customer_id_status_created_at_idx`(`customer_id`, `status`, `created_at`),
    INDEX `invoices_purchase_order_id_idx`(`purchase_order_id`),
    INDEX `invoices_receive_record_id_idx`(`receive_record_id`),
    INDEX `invoices_account_id_idx`(`account_id`),
    INDEX `invoices_business_no_idx`(`business_no`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_application_items` (
    `id` VARCHAR(36) NOT NULL,
    `invoice_id` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `item_type` VARCHAR(50) NULL,
    `content` VARCHAR(255) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `invoice_application_items_invoice_id_created_at_idx`(`invoice_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_details` (
    `id` VARCHAR(36) NOT NULL,
    `invoice_apply_id` VARCHAR(36) NULL,
    `invoice_task_id` VARCHAR(36) NULL,
    `invoice_apply_invoice_id` VARCHAR(36) NULL,
    `amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `invoice_type` VARCHAR(50) NOT NULL,
    `invoice_content` VARCHAR(255) NULL,
    `invoice_code` VARCHAR(100) NULL,
    `invoice_url` VARCHAR(500) NULL,
    `image_url` VARCHAR(500) NULL,
    `file_path` VARCHAR(500) NULL,
    `original_file_name` VARCHAR(255) NULL,
    `mime_type` VARCHAR(100) NULL,
    `invoice_date` DATETIME(3) NULL,
    `remark` VARCHAR(255) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `create_time` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `update_time` DATETIME(3) NOT NULL,

    INDEX `invoice_details_invoice_apply_id_create_time_idx`(`invoice_apply_id`, `create_time`),
    INDEX `invoice_details_invoice_task_id_create_time_idx`(`invoice_task_id`, `create_time`),
    INDEX `invoice_details_invoice_apply_invoice_id_idx`(`invoice_apply_invoice_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_application_receive_records` (
    `invoice_id` VARCHAR(36) NOT NULL,
    `receive_record_id` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,

    INDEX `invoice_application_receive_records_receive_record_id_idx`(`receive_record_id`),
    PRIMARY KEY (`invoice_id`, `receive_record_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_ocr_records` (
    `id` VARCHAR(36) NOT NULL,
    `invoice_id` VARCHAR(36) NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `file_id` VARCHAR(36) NOT NULL,
    `original_file_name` VARCHAR(255) NOT NULL,
    `file_path` VARCHAR(500) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL,
    `file_size_bytes` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `provider` VARCHAR(50) NOT NULL,
    `model` VARCHAR(100) NULL,
    `raw_result` JSON NULL,
    `parsed_result` JSON NULL,
    `field_confidence` JSON NULL,
    `error_message` VARCHAR(500) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `invoice_ocr_records_invoice_id_created_at_idx`(`invoice_id`, `created_at`),
    INDEX `invoice_ocr_records_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ad_subjects` (
    `id` VARCHAR(36) NOT NULL,
    `subject_code` VARCHAR(100) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `platform` ENUM('DOUYIN', 'KUAISHOU', 'XIAOHONGSHU', 'TENCENT', 'OTHER') NOT NULL,
    `organization_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ad_subjects_platform_subject_code_key`(`platform`, `subject_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ad_accounts` (
    `id` VARCHAR(36) NOT NULL,
    `external_id` VARCHAR(100) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `platform` ENUM('DOUYIN', 'KUAISHOU', 'XIAOHONGSHU', 'TENCENT', 'OTHER') NOT NULL,
    `subject_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ad_accounts_customer_id_idx`(`customer_id`),
    UNIQUE INDEX `ad_accounts_platform_external_id_key`(`platform`, `external_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_orders` (
    `id` VARCHAR(36) NOT NULL,
    `order_no` VARCHAR(50) NOT NULL,
    `client_request_id` VARCHAR(100) NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NULL,
    `supplier_id` VARCHAR(36) NULL,
    `supplier_account_id` VARCHAR(36) NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `base_amount` DECIMAL(20, 2) NOT NULL,
    `customer_policy_id` VARCHAR(36) NULL,
    `customer_policy_version_id` VARCHAR(36) NULL,
    `customer_rebate_type` ENUM('FIXED_ADD', 'PRIVATE_DIVIDE') NULL,
    `customer_rebate_rate` DECIMAL(10, 4) NULL,
    `customer_calculation_mode` ENUM('ADD', 'DIVIDE', 'CASH_TO_CREDIT', 'CREDIT_TO_CASH') NULL,
    `customer_base_amount` DECIMAL(20, 2) NULL,
    `customer_cash_amount` DECIMAL(20, 2) NULL,
    `customer_payment_amount` DECIMAL(20, 2) NULL,
    `customer_credit_amount` DECIMAL(20, 2) NULL,
    `customer_rebate_amount` DECIMAL(20, 2) NULL,
    `platform` ENUM('DOUYIN', 'KUAISHOU', 'XIAOHONGSHU', 'TENCENT', 'OTHER') NULL,
    `transaction_type` ENUM('TRANSFER_IN', 'TRANSFER_OUT') NOT NULL DEFAULT 'TRANSFER_IN',
    `business_type` VARCHAR(50) NULL,
    `business_time` DATETIME(3) NULL,
    `inbound_account_id` VARCHAR(100) NULL,
    `inbound_account_name` VARCHAR(120) NULL,
    `outbound_account_id` VARCHAR(100) NULL,
    `outbound_account_name` VARCHAR(120) NULL,
    `ad_subject_id` VARCHAR(36) NULL,
    `ad_account_id` VARCHAR(36) NULL,
    `supplier_policy_id` VARCHAR(36) NULL,
    `supplier_policy_version_id` VARCHAR(36) NULL,
    `supplier_rebate_type` ENUM('FIXED_ADD', 'PRIVATE_DIVIDE') NULL,
    `supplier_rebate_rate` DECIMAL(10, 4) NULL,
    `supplier_cost_rate` DECIMAL(10, 4) NULL,
    `supplier_calculation_mode` ENUM('ADD', 'DIVIDE', 'CASH_TO_CREDIT', 'CREDIT_TO_CASH') NULL,
    `supplier_base_amount` DECIMAL(20, 2) NULL,
    `supplier_cash_amount` DECIMAL(20, 2) NULL,
    `supplier_payment_amount` DECIMAL(20, 2) NULL,
    `supplier_credit_amount` DECIMAL(20, 2) NULL,
    `supplier_rebate_amount` DECIMAL(20, 2) NULL,
    `operating_fee_rate` DECIMAL(10, 4) NULL,
    `operating_fee_amount` DECIMAL(20, 2) NULL,
    `supplier_settlement_type` ENUM('REBATE_ON_BASE', 'PAYMENT_AFTER_REBATE', 'CREDIT_AFTER_REBATE', 'FIXED_PRICE', 'OTHER') NULL,
    `gross_profit` DECIMAL(20, 2) NULL,
    `profit_status` ENUM('PROFIT', 'BREAK_EVEN', 'LOSS') NULL,
    `cost_difference` DECIMAL(20, 2) NULL,
    `customer_receivable` DECIMAL(20, 2) NULL,
    `customer_paid_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `customer_payment_status` ENUM('PENDING', 'PARTIAL', 'PAID') NOT NULL DEFAULT 'PENDING',
    `supplier_payable` DECIMAL(20, 2) NULL,
    `supplier_paid_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `supplier_payment_status` ENUM('PENDING', 'PARTIAL', 'PAID') NOT NULL DEFAULT 'PENDING',
    `customer_promotion_account_id` VARCHAR(36) NULL,
    `customer_credited_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `customer_credit_status` ENUM('PENDING', 'PARTIAL', 'PAID') NOT NULL DEFAULT 'PENDING',
    `cash_account_id` VARCHAR(36) NULL,
    `payment_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `rebate_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `credit_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `rule_id` VARCHAR(36) NULL,
    `rule_version` VARCHAR(50) NULL,
    `rule_type` ENUM('FIXED_ADD', 'PRIVATE_DIVIDE') NULL,
    `rebate_rate` DECIMAL(10, 4) NULL,
    `status` ENUM('DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'SETTLED', 'CANCELLED', 'PENDING_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED') NOT NULL DEFAULT 'DRAFT',
    `remark` VARCHAR(255) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `confirmed_at` DATETIME(3) NULL,
    `confirmed_by` VARCHAR(36) NULL,

    UNIQUE INDEX `purchase_orders_order_no_key`(`order_no`),
    UNIQUE INDEX `purchase_orders_client_request_id_key`(`client_request_id`),
    INDEX `purchase_orders_organization_id_status_idx`(`organization_id`, `status`),
    INDEX `purchase_orders_customer_id_idx`(`customer_id`),
    INDEX `purchase_orders_supplier_id_idx`(`supplier_id`),
    INDEX `purchase_orders_ad_subject_id_idx`(`ad_subject_id`),
    INDEX `purchase_orders_ad_account_id_idx`(`ad_account_id`),
    INDEX `purchase_orders_customer_policy_id_customer_policy_version_i_idx`(`customer_policy_id`, `customer_policy_version_id`),
    INDEX `purchase_orders_supplier_policy_id_supplier_policy_version_i_idx`(`supplier_policy_id`, `supplier_policy_version_id`),
    INDEX `purchase_orders_created_at_order_no_idx`(`created_at`, `order_no`),
    INDEX `purchase_orders_business_time_idx`(`business_time`),
    INDEX `purchase_orders_transaction_type_business_time_idx`(`transaction_type`, `business_time`),
    INDEX `purchase_orders_business_type_business_time_idx`(`business_type`, `business_time`),
    INDEX `purchase_orders_inbound_account_id_idx`(`inbound_account_id`),
    INDEX `purchase_orders_outbound_account_id_idx`(`outbound_account_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_order_credits` (
    `id` VARCHAR(36) NOT NULL,
    `order_id` VARCHAR(36) NOT NULL,
    `promotion_account_id` VARCHAR(36) NOT NULL,
    `idempotency_key` VARCHAR(100) NOT NULL,
    `business_no` VARCHAR(100) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `occurred_at` DATETIME(3) NOT NULL,
    `promotion_transaction_no` VARCHAR(50) NOT NULL,
    `operator_id` VARCHAR(36) NOT NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `purchase_order_credits_promotion_account_id_occurred_at_idx`(`promotion_account_id`, `occurred_at`),
    INDEX `purchase_order_credits_business_no_idx`(`business_no`),
    UNIQUE INDEX `purchase_order_credits_order_id_idempotency_key_key`(`order_id`, `idempotency_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_order_payments` (
    `id` VARCHAR(36) NOT NULL,
    `order_id` VARCHAR(36) NOT NULL,
    `payment_type` ENUM('CUSTOMER_PAYMENT', 'SUPPLIER_PAYMENT') NOT NULL,
    `idempotency_key` VARCHAR(100) NOT NULL,
    `business_no` VARCHAR(100) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `occurred_at` DATETIME(3) NOT NULL,
    `company_transaction_no` VARCHAR(50) NULL,
    `supplier_transaction_no` VARCHAR(50) NULL,
    `operator_id` VARCHAR(36) NOT NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `purchase_order_payments_order_id_payment_type_occurred_at_idx`(`order_id`, `payment_type`, `occurred_at`),
    INDEX `purchase_order_payments_business_no_idx`(`business_no`),
    UNIQUE INDEX `purchase_order_payments_order_id_payment_type_idempotency_ke_key`(`order_id`, `payment_type`, `idempotency_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refunds` (
    `id` VARCHAR(36) NOT NULL,
    `refund_no` VARCHAR(50) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `purchase_order_id` VARCHAR(36) NULL,
    `receive_record_id` VARCHAR(36) NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `original_payment_id` VARCHAR(36) NULL,
    `refund_amount` DECIMAL(20, 2) NOT NULL,
    `refund_reason` VARCHAR(255) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'REFUNDED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `idempotency_key` VARCHAR(100) NOT NULL,
    `applicant_id` VARCHAR(36) NOT NULL,
    `approved_by` VARCHAR(36) NULL,
    `approved_at` DATETIME(3) NULL,
    `executed_by` VARCHAR(36) NULL,
    `executed_at` DATETIME(3) NULL,
    `transaction_no` VARCHAR(50) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `refunds_refund_no_key`(`refund_no`),
    INDEX `refunds_organization_id_status_created_at_idx`(`organization_id`, `status`, `created_at`),
    INDEX `refunds_purchase_order_id_created_at_idx`(`purchase_order_id`, `created_at`),
    INDEX `refunds_customer_id_created_at_idx`(`customer_id`, `created_at`),
    INDEX `refunds_original_payment_id_idx`(`original_payment_id`),
    UNIQUE INDEX `refunds_purchase_order_id_idempotency_key_key`(`purchase_order_id`, `idempotency_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_order_items` (
    `id` VARCHAR(36) NOT NULL,
    `order_id` VARCHAR(36) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `quantity` DECIMAL(20, 4) NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `purchase_order_items_order_id_idx`(`order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `settlements` (
    `id` VARCHAR(36) NOT NULL,
    `settlement_no` VARCHAR(50) NOT NULL,
    `settlement_type` ENUM('CUSTOMER', 'SUPPLIER') NOT NULL DEFAULT 'SUPPLIER',
    `organization_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NULL,
    `supplier_id` VARCHAR(36) NULL,
    `period_start` DATETIME(3) NOT NULL,
    `period_end` DATETIME(3) NOT NULL,
    `order_count` INTEGER NOT NULL DEFAULT 0,
    `total_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `total_rebate` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `payable_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `customer_cash_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `customer_paid_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `customer_refund_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `net_customer_cash_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `customer_credit_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `supplier_cash_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `supplier_paid_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `supplier_credit_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `supplier_payable` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `gross_profit` DECIMAL(20, 2) NULL,
    `realized_profit` DECIMAL(20, 2) NULL,
    `status` ENUM('DRAFT', 'GENERATED', 'CONFIRMED', 'SETTLED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `created_by` VARCHAR(36) NOT NULL,
    `confirmed_by` VARCHAR(36) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `settlements_settlement_no_key`(`settlement_no`),
    INDEX `settlements_organization_id_settlement_type_status_period_st_idx`(`organization_id`, `settlement_type`, `status`, `period_start`, `period_end`),
    INDEX `settlements_organization_id_settlement_type_customer_id_peri_idx`(`organization_id`, `settlement_type`, `customer_id`, `period_start`, `period_end`),
    INDEX `settlements_organization_id_settlement_type_supplier_id_peri_idx`(`organization_id`, `settlement_type`, `supplier_id`, `period_start`, `period_end`),
    INDEX `settlements_customer_id_period_start_period_end_idx`(`customer_id`, `period_start`, `period_end`),
    INDEX `settlements_supplier_id_period_start_period_end_idx`(`supplier_id`, `period_start`, `period_end`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `settlement_items` (
    `id` VARCHAR(36) NOT NULL,
    `settlement_id` VARCHAR(36) NOT NULL,
    `order_id` VARCHAR(36) NOT NULL,
    `settlement_type` ENUM('CUSTOMER', 'SUPPLIER') NOT NULL DEFAULT 'SUPPLIER',
    `customer_id` VARCHAR(36) NULL,
    `supplier_id` VARCHAR(36) NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `payment_amount` DECIMAL(20, 2) NOT NULL,
    `rebate_amount` DECIMAL(20, 2) NOT NULL,
    `payable_amount` DECIMAL(20, 2) NOT NULL,
    `base_amount` DECIMAL(20, 2) NULL,
    `cash_amount` DECIMAL(20, 2) NULL,
    `credit_amount` DECIMAL(20, 2) NULL,
    `refund_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `gross_profit` DECIMAL(20, 2) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `settlement_items_customer_id_settlement_type_idx`(`customer_id`, `settlement_type`),
    INDEX `settlement_items_supplier_id_settlement_type_idx`(`supplier_id`, `settlement_type`),
    UNIQUE INDEX `settlement_items_settlement_id_order_id_key`(`settlement_id`, `order_id`),
    UNIQUE INDEX `settlement_items_settlement_type_order_id_key`(`settlement_type`, `order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(36) NOT NULL,
    `operator_id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NULL,
    `action_type` VARCHAR(100) NOT NULL,
    `business_type` VARCHAR(100) NULL,
    `business_id` VARCHAR(100) NULL,
    `before_data` JSON NULL,
    `after_data` JSON NULL,
    `result` ENUM('SUCCESS', 'FAILURE') NOT NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_operator_id_created_at_idx`(`operator_id`, `created_at`),
    INDEX `audit_logs_organization_id_created_at_idx`(`organization_id`, `created_at`),
    INDEX `audit_logs_business_type_business_id_idx`(`business_type`, `business_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_posting_applies` (
    `id` VARCHAR(36) NOT NULL,
    `apply_no` VARCHAR(60) NOT NULL,
    `organization_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `apply_type` VARCHAR(50) NOT NULL DEFAULT 'RECHARGE',
    `total_amount` DECIMAL(20, 2) NOT NULL,
    `paid_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `service_fee_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `actual_pay_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `currency` CHAR(3) NOT NULL DEFAULT 'CNY',
    `payer_account_id` VARCHAR(36) NULL,
    `payee_account_id` VARCHAR(36) NULL,
    `payment_method` VARCHAR(50) NULL,
    `status` ENUM('DRAFT', 'REVIEWING', 'APPROVED', 'REJECTED', 'REVOKED', 'PAID', 'COMPLETED') NOT NULL DEFAULT 'DRAFT',
    `oa_status` ENUM('PENDING', 'PROCESSING', 'APPROVED', 'REJECTED', 'FAILED', 'RETRYING') NOT NULL DEFAULT 'PENDING',
    `oa_flow_no` VARCHAR(100) NULL,
    `contract_no` VARCHAR(100) NULL,
    `remark` VARCHAR(500) NULL,
    `attachment_url` VARCHAR(500) NULL,
    `receipt_url` VARCHAR(500) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `submitted_by` VARCHAR(36) NULL,
    `submitted_at` DATETIME(3) NULL,
    `approved_by` VARCHAR(36) NULL,
    `approved_at` DATETIME(3) NULL,
    `paid_by` VARCHAR(36) NULL,
    `paid_at` DATETIME(3) NULL,
    `completed_by` VARCHAR(36) NULL,
    `completed_at` DATETIME(3) NULL,
    `reject_reason` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `transaction_id` VARCHAR(36) NULL,

    UNIQUE INDEX `payment_posting_applies_apply_no_key`(`apply_no`),
    UNIQUE INDEX `payment_posting_applies_transaction_id_key`(`transaction_id`),
    INDEX `payment_posting_applies_organization_id_status_created_at_idx`(`organization_id`, `status`, `created_at`),
    INDEX `payment_posting_applies_customer_id_created_at_idx`(`customer_id`, `created_at`),
    INDEX `payment_posting_applies_oa_flow_no_idx`(`oa_flow_no`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_posting_apply_details` (
    `id` VARCHAR(36) NOT NULL,
    `apply_id` VARCHAR(36) NOT NULL,
    `expense_type_id` VARCHAR(100) NULL,
    `expense_type` ENUM('AD_RECHARGE', 'SERVICE_FEE', 'REFUND', 'OTHER') NOT NULL DEFAULT 'AD_RECHARGE',
    `apply_amount` DECIMAL(20, 2) NOT NULL,
    `paid_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `service_fee_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `payment_posting_apply_details_apply_id_idx`(`apply_id`),
    INDEX `payment_posting_apply_details_expense_type_idx`(`expense_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_posting_apply_receive_records` (
    `id` VARCHAR(36) NOT NULL,
    `apply_id` VARCHAR(36) NOT NULL,
    `receive_record_id` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_posting_apply_receive_records_receive_record_id_idx`(`receive_record_id`),
    UNIQUE INDEX `payment_posting_apply_receive_records_apply_id_receive_recor_key`(`apply_id`, `receive_record_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_posting_oa_applies` (
    `id` VARCHAR(36) NOT NULL,
    `apply_id` VARCHAR(36) NOT NULL,
    `oa_flow_no` VARCHAR(100) NOT NULL,
    `oa_status` ENUM('PENDING', 'PROCESSING', 'APPROVED', 'REJECTED', 'FAILED', 'RETRYING') NOT NULL DEFAULT 'PENDING',
    `oa_type` VARCHAR(50) NOT NULL DEFAULT 'PAYMENT_APPROVAL',
    `applicant_id` VARCHAR(36) NOT NULL,
    `approver_id` VARCHAR(36) NULL,
    `approved_at` DATETIME(3) NULL,
    `reject_reason` VARCHAR(500) NULL,
    `retry_count` INTEGER NOT NULL DEFAULT 0,
    `last_retry_at` DATETIME(3) NULL,
    `error_message` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_posting_oa_applies_oa_flow_no_key`(`oa_flow_no`),
    INDEX `payment_posting_oa_applies_apply_id_idx`(`apply_id`),
    INDEX `payment_posting_oa_applies_oa_status_created_at_idx`(`oa_status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_orders` (
    `id` VARCHAR(36) NOT NULL,
    `order_no` VARCHAR(50) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NULL,
    `contract_subject` VARCHAR(200) NULL,
    `transfer_category` ENUM('AD_ACCOUNT', 'SHARED_WALLET') NOT NULL DEFAULT 'AD_ACCOUNT',
    `delivery_type` ENUM('BIDDING', 'NON_BIDDING') NOT NULL DEFAULT 'BIDDING',
    `business_type` VARCHAR(50) NULL,
    `total_receivable_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `actual_received_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `service_cost_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `credit_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `service_fee_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'PENDING_CONFIRM', 'CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `confirmed_by` VARCHAR(36) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `confirmed_phone` VARCHAR(20) NULL,
    `confirmed_ip` VARCHAR(50) NULL,
    `created_by` VARCHAR(36) NULL,
    `remark` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `service_orders_order_no_key`(`order_no`),
    INDEX `service_orders_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `service_orders_organization_id_created_at_idx`(`organization_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_order_receive_records` (
    `id` VARCHAR(36) NOT NULL,
    `service_order_id` VARCHAR(36) NOT NULL,
    `receive_record_id` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `serviceFee` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `used_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `service_order_receive_records_receive_record_id_idx`(`receive_record_id`),
    UNIQUE INDEX `service_order_receive_records_service_order_id_receive_recor_key`(`service_order_id`, `receive_record_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_order_purchase_records` (
    `id` VARCHAR(36) NOT NULL,
    `service_order_id` VARCHAR(36) NOT NULL,
    `purchase_order_id` VARCHAR(36) NULL,
    `ad_account_id` VARCHAR(36) NULL,
    `ad_subject_id` VARCHAR(36) NULL,
    `transfer_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `receivable_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `service_order_purchase_records_service_order_id_idx`(`service_order_id`),
    INDEX `service_order_purchase_records_purchase_order_id_idx`(`purchase_order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `consumption_records` (
    `id` VARCHAR(36) NOT NULL,
    `record_no` VARCHAR(50) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `organization_id` VARCHAR(36) NULL,
    `ad_account_id` VARCHAR(36) NULL,
    `ad_subject_id` VARCHAR(36) NULL,
    `consumption_date` DATETIME(3) NOT NULL,
    `credit_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `cash_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `rebate_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `service_cost` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `profit_amount` DECIMAL(18, 4) NOT NULL DEFAULT 0,
    `remark` VARCHAR(500) NULL,
    `created_by` VARCHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `consumption_records_record_no_key`(`record_no`),
    INDEX `consumption_records_customer_id_consumption_date_idx`(`customer_id`, `consumption_date`),
    INDEX `consumption_records_organization_id_consumption_date_idx`(`organization_id`, `consumption_date`),
    INDEX `consumption_records_ad_account_id_consumption_date_idx`(`ad_account_id`, `consumption_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `table_column_configs` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `table_key` VARCHAR(100) NOT NULL,
    `columns` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `table_column_configs_user_id_idx`(`user_id`),
    UNIQUE INDEX `table_column_configs_user_id_table_key_key`(`user_id`, `table_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departments` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `parent_id` VARCHAR(36) NULL,
    `sort` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `departments_code_key`(`code`),
    INDEX `departments_parent_id_idx`(`parent_id`),
    INDEX `departments_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_contracts` (
    `id` VARCHAR(36) NOT NULL,
    `contract_no` VARCHAR(60) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `party_a` VARCHAR(200) NULL,
    `party_b` VARCHAR(200) NULL,
    `sign_date` DATE NULL,
    `effective_date` DATE NULL,
    `expiry_date` DATE NULL,
    `amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'EXPIRING', 'EXPIRED', 'TERMINATED') NOT NULL DEFAULT 'DRAFT',
    `remark` VARCHAR(500) NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `approved_by` VARCHAR(36) NULL,
    `approved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `customer_contracts_contract_no_key`(`contract_no`),
    INDEX `customer_contracts_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `customer_contracts_expiry_date_status_idx`(`expiry_date`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_contract_attachments` (
    `id` VARCHAR(36) NOT NULL,
    `contract_id` VARCHAR(36) NOT NULL,
    `file_name` VARCHAR(200) NOT NULL,
    `file_url` VARCHAR(500) NOT NULL,
    `file_size` INTEGER NOT NULL DEFAULT 0,
    `file_type` VARCHAR(50) NULL,
    `uploaded_by` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `customer_contract_attachments_contract_id_idx`(`contract_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_payment_accounts` (
    `id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `account_name` VARCHAR(100) NOT NULL,
    `account_number` VARCHAR(50) NOT NULL,
    `bank_name` VARCHAR(100) NOT NULL,
    `auto_post` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `customer_payment_accounts_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `customer_payment_accounts_account_number_idx`(`account_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_fee_configs` (
    `id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `rate` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `default_amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `need_invoice` BOOLEAN NOT NULL DEFAULT true,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `service_fee_configs_customer_id_key`(`customer_id`),
    INDEX `service_fee_configs_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_rebate_policy_change_requests` (
    `id` VARCHAR(36) NOT NULL,
    `policy_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `change_data` TEXT NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `applicant_id` VARCHAR(36) NOT NULL,
    `approver_id` VARCHAR(36) NULL,
    `approved_at` DATETIME(3) NULL,
    `reject_reason` VARCHAR(500) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `customer_rebate_policy_change_requests_policy_id_status_idx`(`policy_id`, `status`),
    INDEX `customer_rebate_policy_change_requests_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `customer_rebate_policy_change_requests_applicant_id_idx`(`applicant_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receive_refunds` (
    `id` VARCHAR(36) NOT NULL,
    `refund_no` VARCHAR(60) NOT NULL,
    `receive_record_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `fee_type` VARCHAR(50) NOT NULL DEFAULT 'REFUND',
    `reason` VARCHAR(500) NULL,
    `deduct_wallet` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'EXECUTED') NOT NULL DEFAULT 'PENDING_APPROVAL',
    `applicant_id` VARCHAR(36) NOT NULL,
    `approver_id` VARCHAR(36) NULL,
    `approved_at` DATETIME(3) NULL,
    `executed_at` DATETIME(3) NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `receive_refunds_refund_no_key`(`refund_no`),
    INDEX `receive_refunds_receive_record_id_status_idx`(`receive_record_id`, `status`),
    INDEX `receive_refunds_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `receive_refunds_applicant_id_idx`(`applicant_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `type` ENUM('APPROVAL_TODO', 'CONTRACT_EXPIRY', 'SYSTEM') NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `content` TEXT NULL,
    `status` ENUM('UNREAD', 'READ') NOT NULL DEFAULT 'UNREAD',
    `link` VARCHAR(200) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `notifications_user_id_status_idx`(`user_id`, `status`),
    INDEX `notifications_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_users` (
    `id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `display_name` VARCHAR(100) NULL,
    `phone` VARCHAR(20) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `customer_users_customer_id_key`(`customer_id`),
    UNIQUE INDEX `customer_users_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agent_users` (
    `id` VARCHAR(36) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `display_name` VARCHAR(100) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `agent_users_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agent_customers` (
    `id` VARCHAR(36) NOT NULL,
    `agent_user_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `agent_customers_customer_id_idx`(`customer_id`),
    UNIQUE INDEX `agent_customers_agent_user_id_customer_id_key`(`agent_user_id`, `customer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recharge_requests` (
    `id` VARCHAR(36) NOT NULL,
    `request_no` VARCHAR(50) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `customer_user_id` VARCHAR(36) NOT NULL,
    `promotion_account_id` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `fund_type` ENUM('PUBLIC', 'PRIVATE') NOT NULL DEFAULT 'PRIVATE',
    `customer_rebate` DECIMAL(5, 2) NULL,
    `cost_rebate` DECIMAL(5, 2) NULL,
    `remit_amount` DECIMAL(20, 2) NULL,
    `port_id` VARCHAR(36) NULL,
    `remark` VARCHAR(255) NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `agent_user_id` VARCHAR(36) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `reject_reason` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `recharge_requests_request_no_key`(`request_no`),
    INDEX `recharge_requests_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `recharge_requests_status_created_at_idx`(`status`, `created_at`),
    INDEX `recharge_requests_promotion_account_id_idx`(`promotion_account_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refund_requests` (
    `id` VARCHAR(36) NOT NULL,
    `request_no` VARCHAR(50) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `customer_user_id` VARCHAR(36) NOT NULL,
    `promotion_account_id` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(20, 2) NOT NULL,
    `fund_type` ENUM('PUBLIC', 'PRIVATE') NOT NULL DEFAULT 'PRIVATE',
    `cash_amount` DECIMAL(20, 2) NULL,
    `remark` VARCHAR(255) NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `agent_user_id` VARCHAR(36) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `reject_reason` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `refund_requests_request_no_key`(`request_no`),
    INDEX `refund_requests_customer_id_status_idx`(`customer_id`, `status`),
    INDEX `refund_requests_status_created_at_idx`(`status`, `created_at`),
    INDEX `refund_requests_promotion_account_id_idx`(`promotion_account_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agent_wallets` (
    `id` VARCHAR(36) NOT NULL,
    `agent_user_id` VARCHAR(36) NOT NULL,
    `balance` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `agent_wallets_agent_user_id_key`(`agent_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agent_wallet_transactions` (
    `id` VARCHAR(36) NOT NULL,
    `transaction_no` VARCHAR(50) NOT NULL,
    `agent_wallet_id` VARCHAR(36) NOT NULL,
    `business_type` ENUM('CHARGE_CONFIRM', 'AGENT_PAYOUT', 'REFUND_BACK') NOT NULL,
    `business_no` VARCHAR(100) NOT NULL,
    `change_amount` DECIMAL(20, 2) NOT NULL,
    `balance_before` DECIMAL(20, 2) NOT NULL,
    `balance_after` DECIMAL(20, 2) NOT NULL,
    `operator_id` VARCHAR(36) NOT NULL,
    `remark` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `agent_wallet_transactions_transaction_no_key`(`transaction_no`),
    INDEX `agent_wallet_transactions_agent_wallet_id_created_at_idx`(`agent_wallet_id`, `created_at`),
    INDEX `agent_wallet_transactions_business_type_created_at_idx`(`business_type`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `operation_logs` (
    `id` VARCHAR(36) NOT NULL,
    `operator_id` VARCHAR(36) NULL,
    `operator_name` VARCHAR(100) NOT NULL,
    `action_type` ENUM('LOGIN', 'LOGOUT', 'CONFIRM_RECHARGE', 'REJECT_RECHARGE', 'APPROVE_REFUND', 'REJECT_REFUND', 'AGENT_PAYOUT', 'OTHER') NOT NULL,
    `target_type` VARCHAR(50) NULL,
    `target_no` VARCHAR(50) NULL,
    `detail` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `operation_logs_action_type_created_at_idx`(`action_type`, `created_at`),
    INDEX `operation_logs_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recharge_account_configs` (
    `id` VARCHAR(36) NOT NULL,
    `config_type` ENUM('PUBLIC', 'PRIVATE') NOT NULL,
    `account_name` VARCHAR(100) NULL,
    `bank_name` VARCHAR(100) NULL,
    `account_no` VARCHAR(50) NULL,
    `remark` VARCHAR(200) NULL,
    `updated_by` VARCHAR(36) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `recharge_account_configs_config_type_key`(`config_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permission_id_fkey` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vouchers` ADD CONSTRAINT `vouchers_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_entries` ADD CONSTRAINT `voucher_entries_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `vouchers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voucher_entries` ADD CONSTRAINT `voucher_entries_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_supplier_account_id_fkey` FOREIGN KEY (`supplier_account_id`) REFERENCES `supplier_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `vouchers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_adjustment_id_fkey` FOREIGN KEY (`adjustment_id`) REFERENCES `financial_adjustments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customers` ADD CONSTRAINT `customers_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customers` ADD CONSTRAINT `customers_agent_id_fkey` FOREIGN KEY (`agent_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policies` ADD CONSTRAINT `customer_rebate_policies_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policies` ADD CONSTRAINT `customer_rebate_policies_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policies` ADD CONSTRAINT `customer_rebate_policies_ad_subject_id_fkey` FOREIGN KEY (`ad_subject_id`) REFERENCES `ad_subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policies` ADD CONSTRAINT `customer_rebate_policies_ad_account_id_fkey` FOREIGN KEY (`ad_account_id`) REFERENCES `ad_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policy_versions` ADD CONSTRAINT `customer_rebate_policy_versions_policy_id_fkey` FOREIGN KEY (`policy_id`) REFERENCES `customer_rebate_policies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policy_versions` ADD CONSTRAINT `customer_rebate_policy_versions_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_rebate_policies` ADD CONSTRAINT `supplier_rebate_policies_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_rebate_policies` ADD CONSTRAINT `supplier_rebate_policies_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_rebate_policies` ADD CONSTRAINT `supplier_rebate_policies_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_rebate_policies` ADD CONSTRAINT `supplier_rebate_policies_ad_subject_id_fkey` FOREIGN KEY (`ad_subject_id`) REFERENCES `ad_subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_rebate_policies` ADD CONSTRAINT `supplier_rebate_policies_ad_account_id_fkey` FOREIGN KEY (`ad_account_id`) REFERENCES `ad_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_rebate_policy_versions` ADD CONSTRAINT `supplier_rebate_policy_versions_policy_id_fkey` FOREIGN KEY (`policy_id`) REFERENCES `supplier_rebate_policies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_rebate_policy_versions` ADD CONSTRAINT `supplier_rebate_policy_versions_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rebate_records` ADD CONSTRAINT `rebate_records_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rebate_records` ADD CONSTRAINT `rebate_records_rebate_rule_id_fkey` FOREIGN KEY (`rebate_rule_id`) REFERENCES `rebate_rules`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rebate_records` ADD CONSTRAINT `rebate_records_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rebate_records` ADD CONSTRAINT `rebate_records_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rebate_records` ADD CONSTRAINT `rebate_records_confirmed_by_fkey` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `organizations` ADD CONSTRAINT `organizations_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sourcing_settings` ADD CONSTRAINT `sourcing_settings_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_organizations` ADD CONSTRAINT `user_organizations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_organizations` ADD CONSTRAINT `user_organizations_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliations` ADD CONSTRAINT `reconciliations_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliations` ADD CONSTRAINT `reconciliations_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliations` ADD CONSTRAINT `reconciliations_promotion_account_id_fkey` FOREIGN KEY (`promotion_account_id`) REFERENCES `promotion_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliations` ADD CONSTRAINT `reconciliations_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reconciliations` ADD CONSTRAINT `reconciliations_completed_by_fkey` FOREIGN KEY (`completed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `channels` ADD CONSTRAINT `channels_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `suppliers` ADD CONSTRAINT `suppliers_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_accounts` ADD CONSTRAINT `supplier_accounts_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `promotion_accounts` ADD CONSTRAINT `promotion_accounts_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `promotion_accounts` ADD CONSTRAINT `promotion_accounts_channel_id_fkey` FOREIGN KEY (`channel_id`) REFERENCES `channels`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `promotion_accounts` ADD CONSTRAINT `promotion_accounts_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `promotion_accounts` ADD CONSTRAINT `promotion_accounts_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `promotion_transactions` ADD CONSTRAINT `promotion_transactions_promotion_account_id_fkey` FOREIGN KEY (`promotion_account_id`) REFERENCES `promotion_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `promotion_transactions` ADD CONSTRAINT `promotion_transactions_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `promotion_transactions` ADD CONSTRAINT `promotion_transactions_adjustment_id_fkey` FOREIGN KEY (`adjustment_id`) REFERENCES `financial_adjustments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_adjustments` ADD CONSTRAINT `financial_adjustments_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_adjustments` ADD CONSTRAINT `financial_adjustments_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_adjustments` ADD CONSTRAINT `financial_adjustments_promotion_account_id_fkey` FOREIGN KEY (`promotion_account_id`) REFERENCES `promotion_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_adjustments` ADD CONSTRAINT `financial_adjustments_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_adjustments` ADD CONSTRAINT `financial_adjustments_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_adjustments` ADD CONSTRAINT `financial_adjustments_executed_by_fkey` FOREIGN KEY (`executed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_wallets` ADD CONSTRAINT `customer_wallets_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_wallets` ADD CONSTRAINT `customer_wallets_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_wallet_transactions` ADD CONSTRAINT `customer_wallet_transactions_wallet_id_fkey` FOREIGN KEY (`wallet_id`) REFERENCES `customer_wallets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_wallet_transactions` ADD CONSTRAINT `customer_wallet_transactions_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_transactions` ADD CONSTRAINT `bank_transactions_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_transactions` ADD CONSTRAINT `bank_transactions_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_transactions` ADD CONSTRAINT `bank_transactions_matched_customer_id_fkey` FOREIGN KEY (`matched_customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_transactions` ADD CONSTRAINT `bank_transactions_matched_purchase_order_id_fkey` FOREIGN KEY (`matched_purchase_order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bank_transactions` ADD CONSTRAINT `bank_transactions_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_purchase_order_id_fkey` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_bank_transaction_id_fkey` FOREIGN KEY (`bank_transaction_id`) REFERENCES `bank_transactions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_records` ADD CONSTRAINT `receive_records_confirmed_by_fkey` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_postings` ADD CONSTRAINT `receive_postings_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_postings` ADD CONSTRAINT `receive_postings_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_postings` ADD CONSTRAINT `receive_postings_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_postings` ADD CONSTRAINT `receive_postings_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_record_details` ADD CONSTRAINT `receive_record_details_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_record_details` ADD CONSTRAINT `receive_record_details_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_invoice_profiles` ADD CONSTRAINT `customer_invoice_profiles_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_receive_record_detail_id_fkey` FOREIGN KEY (`receive_record_detail_id`) REFERENCES `receive_record_details`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_invoice_profile_id_fkey` FOREIGN KEY (`invoice_profile_id`) REFERENCES `customer_invoice_profiles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_reviewed_by_fkey` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_completed_by_fkey` FOREIGN KEY (`completed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_service_fees` ADD CONSTRAINT `receive_service_fees_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_service_fees` ADD CONSTRAINT `receive_service_fees_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_purchase_order_id_fkey` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_confirmed_by_fkey` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_voided_by_fkey` FOREIGN KEY (`voided_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_application_items` ADD CONSTRAINT `invoice_application_items_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_details` ADD CONSTRAINT `invoice_details_invoice_apply_id_fkey` FOREIGN KEY (`invoice_apply_id`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_details` ADD CONSTRAINT `invoice_details_invoice_task_id_fkey` FOREIGN KEY (`invoice_task_id`) REFERENCES `invoice_tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_details` ADD CONSTRAINT `invoice_details_invoice_apply_invoice_id_fkey` FOREIGN KEY (`invoice_apply_invoice_id`) REFERENCES `invoice_application_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_details` ADD CONSTRAINT `invoice_details_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_application_receive_records` ADD CONSTRAINT `invoice_application_receive_records_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_application_receive_records` ADD CONSTRAINT `invoice_application_receive_records_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_ocr_records` ADD CONSTRAINT `invoice_ocr_records_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_ocr_records` ADD CONSTRAINT `invoice_ocr_records_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_ocr_records` ADD CONSTRAINT `invoice_ocr_records_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ad_subjects` ADD CONSTRAINT `ad_subjects_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ad_accounts` ADD CONSTRAINT `ad_accounts_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `ad_subjects`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ad_accounts` ADD CONSTRAINT `ad_accounts_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_supplier_account_id_fkey` FOREIGN KEY (`supplier_account_id`) REFERENCES `supplier_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_customer_policy_id_fkey` FOREIGN KEY (`customer_policy_id`) REFERENCES `customer_rebate_policies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_customer_policy_version_id_fkey` FOREIGN KEY (`customer_policy_version_id`) REFERENCES `customer_rebate_policy_versions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_ad_subject_id_fkey` FOREIGN KEY (`ad_subject_id`) REFERENCES `ad_subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_ad_account_id_fkey` FOREIGN KEY (`ad_account_id`) REFERENCES `ad_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_supplier_policy_id_fkey` FOREIGN KEY (`supplier_policy_id`) REFERENCES `supplier_rebate_policies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_supplier_policy_version_id_fkey` FOREIGN KEY (`supplier_policy_version_id`) REFERENCES `supplier_rebate_policy_versions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_cash_account_id_fkey` FOREIGN KEY (`cash_account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_customer_promotion_account_id_fkey` FOREIGN KEY (`customer_promotion_account_id`) REFERENCES `promotion_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_confirmed_by_fkey` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_rule_id_fkey` FOREIGN KEY (`rule_id`) REFERENCES `rebate_rules`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `purchase_orders_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_order_credits` ADD CONSTRAINT `purchase_order_credits_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_order_credits` ADD CONSTRAINT `purchase_order_credits_promotion_account_id_fkey` FOREIGN KEY (`promotion_account_id`) REFERENCES `promotion_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_order_credits` ADD CONSTRAINT `purchase_order_credits_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_order_payments` ADD CONSTRAINT `purchase_order_payments_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_order_payments` ADD CONSTRAINT `purchase_order_payments_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_purchase_order_id_fkey` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_original_payment_id_fkey` FOREIGN KEY (`original_payment_id`) REFERENCES `purchase_order_payments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_applicant_id_fkey` FOREIGN KEY (`applicant_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_executed_by_fkey` FOREIGN KEY (`executed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_order_items` ADD CONSTRAINT `purchase_order_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlements` ADD CONSTRAINT `settlements_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlements` ADD CONSTRAINT `settlements_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlements` ADD CONSTRAINT `settlements_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlements` ADD CONSTRAINT `settlements_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlements` ADD CONSTRAINT `settlements_confirmed_by_fkey` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlement_items` ADD CONSTRAINT `settlement_items_settlement_id_fkey` FOREIGN KEY (`settlement_id`) REFERENCES `settlements`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlement_items` ADD CONSTRAINT `settlement_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_operator_id_fkey` FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_payer_account_id_fkey` FOREIGN KEY (`payer_account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_payee_account_id_fkey` FOREIGN KEY (`payee_account_id`) REFERENCES `accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_submitted_by_fkey` FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_paid_by_fkey` FOREIGN KEY (`paid_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_completed_by_fkey` FOREIGN KEY (`completed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_applies` ADD CONSTRAINT `payment_posting_applies_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_apply_details` ADD CONSTRAINT `payment_posting_apply_details_apply_id_fkey` FOREIGN KEY (`apply_id`) REFERENCES `payment_posting_applies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_apply_receive_records` ADD CONSTRAINT `payment_posting_apply_receive_records_apply_id_fkey` FOREIGN KEY (`apply_id`) REFERENCES `payment_posting_applies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_apply_receive_records` ADD CONSTRAINT `payment_posting_apply_receive_records_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_oa_applies` ADD CONSTRAINT `payment_posting_oa_applies_apply_id_fkey` FOREIGN KEY (`apply_id`) REFERENCES `payment_posting_applies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_oa_applies` ADD CONSTRAINT `payment_posting_oa_applies_applicant_id_fkey` FOREIGN KEY (`applicant_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_posting_oa_applies` ADD CONSTRAINT `payment_posting_oa_applies_approver_id_fkey` FOREIGN KEY (`approver_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_orders` ADD CONSTRAINT `service_orders_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_orders` ADD CONSTRAINT `service_orders_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_orders` ADD CONSTRAINT `service_orders_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_orders` ADD CONSTRAINT `service_orders_confirmed_by_fkey` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_order_receive_records` ADD CONSTRAINT `service_order_receive_records_service_order_id_fkey` FOREIGN KEY (`service_order_id`) REFERENCES `service_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_order_receive_records` ADD CONSTRAINT `service_order_receive_records_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_order_purchase_records` ADD CONSTRAINT `service_order_purchase_records_service_order_id_fkey` FOREIGN KEY (`service_order_id`) REFERENCES `service_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_order_purchase_records` ADD CONSTRAINT `service_order_purchase_records_purchase_order_id_fkey` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `consumption_records` ADD CONSTRAINT `consumption_records_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `consumption_records` ADD CONSTRAINT `consumption_records_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `table_column_configs` ADD CONSTRAINT `table_column_configs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `departments` ADD CONSTRAINT `departments_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_contracts` ADD CONSTRAINT `customer_contracts_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_contract_attachments` ADD CONSTRAINT `customer_contract_attachments_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `customer_contracts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_payment_accounts` ADD CONSTRAINT `customer_payment_accounts_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_fee_configs` ADD CONSTRAINT `service_fee_configs_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policy_change_requests` ADD CONSTRAINT `customer_rebate_policy_change_requests_policy_id_fkey` FOREIGN KEY (`policy_id`) REFERENCES `customer_rebate_policies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_rebate_policy_change_requests` ADD CONSTRAINT `customer_rebate_policy_change_requests_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_refunds` ADD CONSTRAINT `receive_refunds_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `receive_refunds` ADD CONSTRAINT `receive_refunds_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_users` ADD CONSTRAINT `customer_users_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_customers` ADD CONSTRAINT `agent_customers_agent_user_id_fkey` FOREIGN KEY (`agent_user_id`) REFERENCES `agent_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_customers` ADD CONSTRAINT `agent_customers_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recharge_requests` ADD CONSTRAINT `recharge_requests_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recharge_requests` ADD CONSTRAINT `recharge_requests_customer_user_id_fkey` FOREIGN KEY (`customer_user_id`) REFERENCES `customer_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recharge_requests` ADD CONSTRAINT `recharge_requests_promotion_account_id_fkey` FOREIGN KEY (`promotion_account_id`) REFERENCES `promotion_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recharge_requests` ADD CONSTRAINT `recharge_requests_port_id_fkey` FOREIGN KEY (`port_id`) REFERENCES `channels`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recharge_requests` ADD CONSTRAINT `recharge_requests_agent_user_id_fkey` FOREIGN KEY (`agent_user_id`) REFERENCES `agent_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_requests` ADD CONSTRAINT `refund_requests_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_requests` ADD CONSTRAINT `refund_requests_customer_user_id_fkey` FOREIGN KEY (`customer_user_id`) REFERENCES `customer_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_requests` ADD CONSTRAINT `refund_requests_promotion_account_id_fkey` FOREIGN KEY (`promotion_account_id`) REFERENCES `promotion_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_requests` ADD CONSTRAINT `refund_requests_agent_user_id_fkey` FOREIGN KEY (`agent_user_id`) REFERENCES `agent_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_wallets` ADD CONSTRAINT `agent_wallets_agent_user_id_fkey` FOREIGN KEY (`agent_user_id`) REFERENCES `agent_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_wallet_transactions` ADD CONSTRAINT `agent_wallet_transactions_agent_wallet_id_fkey` FOREIGN KEY (`agent_wallet_id`) REFERENCES `agent_wallets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

