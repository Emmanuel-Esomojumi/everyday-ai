-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('AIRTIME', 'DATA');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'FULFILLMENT_PENDING', 'SUCCESSFUL', 'FAILED', 'REFUND_PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'INITIATED', 'SUCCESSFUL', 'FAILED', 'CANCELLED', 'REVERSED');

-- CreateEnum
CREATE TYPE "FulfillmentStatus" AS ENUM ('NOT_STARTED', 'PENDING', 'SUCCESSFUL', 'FAILED', 'REFUND_PENDING', 'REFUNDED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320),
    "emailVerifiedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "userId" UUID NOT NULL,
    "displayName" VARCHAR(120),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "reference" VARCHAR(80) NOT NULL,
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "type" "TransactionType" NOT NULL,
    "status" "TransactionStatus" NOT NULL DEFAULT 'PAYMENT_PENDING',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "fulfillmentStatus" "FulfillmentStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'NGN',
    "productCode" VARCHAR(100),
    "recipient" VARCHAR(32),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentAttempt" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "providerReference" VARCHAR(120),
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "checkoutUrl" TEXT,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "attemptNumber" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PaymentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FulfillmentAttempt" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "providerReference" VARCHAR(120),
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "status" "FulfillmentStatus" NOT NULL DEFAULT 'PENDING',
    "responseCode" VARCHAR(80),
    "attemptedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "FulfillmentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookEvent" (
    "id" UUID NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "eventId" VARCHAR(160) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "payloadHash" CHAR(64) NOT NULL,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMPTZ(3),
    "errorCode" VARCHAR(80),

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionStatusHistory" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "fromStatus" "TransactionStatus",
    "toStatus" "TransactionStatus" NOT NULL,
    "changedBy" UUID,
    "reasonCode" VARCHAR(80),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransactionStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleRecord" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "productName" VARCHAR(160) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceMinor" BIGINT NOT NULL,
    "totalMinor" BIGINT NOT NULL,
    "soldAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SaleRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" UUID NOT NULL,
    "actorUserId" UUID,
    "action" VARCHAR(100) NOT NULL,
    "targetType" VARCHAR(80) NOT NULL,
    "targetId" VARCHAR(120),
    "requestId" VARCHAR(100),
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_reference_key" ON "Transaction"("reference");

-- CreateIndex
CREATE INDEX "Transaction_userId_createdAt_idx" ON "Transaction"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Transaction_paymentStatus_fulfillmentStatus_createdAt_idx" ON "Transaction"("paymentStatus", "fulfillmentStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_userId_idempotencyKey_key" ON "Transaction"("userId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_providerReference_key" ON "PaymentAttempt"("providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_idempotencyKey_key" ON "PaymentAttempt"("idempotencyKey");

-- CreateIndex
CREATE INDEX "PaymentAttempt_transactionId_createdAt_idx" ON "PaymentAttempt"("transactionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_transactionId_attemptNumber_key" ON "PaymentAttempt"("transactionId", "attemptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FulfillmentAttempt_providerReference_key" ON "FulfillmentAttempt"("providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "FulfillmentAttempt_idempotencyKey_key" ON "FulfillmentAttempt"("idempotencyKey");

-- CreateIndex
CREATE INDEX "FulfillmentAttempt_transactionId_attemptedAt_idx" ON "FulfillmentAttempt"("transactionId", "attemptedAt");

-- CreateIndex
CREATE INDEX "WebhookEvent_processedAt_receivedAt_idx" ON "WebhookEvent"("processedAt", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_provider_eventId_key" ON "WebhookEvent"("provider", "eventId");

-- CreateIndex
CREATE INDEX "TransactionStatusHistory_transactionId_createdAt_idx" ON "TransactionStatusHistory"("transactionId", "createdAt");

-- CreateIndex
CREATE INDEX "SaleRecord_userId_soldAt_idx" ON "SaleRecord"("userId", "soldAt");

-- CreateIndex
CREATE INDEX "AuditEvent_actorUserId_createdAt_idx" ON "AuditEvent"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_targetType_targetId_createdAt_idx" ON "AuditEvent"("targetType", "targetId", "createdAt");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FulfillmentAttempt" ADD CONSTRAINT "FulfillmentAttempt_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionStatusHistory" ADD CONSTRAINT "TransactionStatusHistory_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionStatusHistory" ADD CONSTRAINT "TransactionStatusHistory_changedBy_fkey" FOREIGN KEY ("changedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleRecord" ADD CONSTRAINT "SaleRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Supabase manages auth.users. This FK keeps public application users aligned
-- with verified Supabase Auth identities.
ALTER TABLE "User"
ADD CONSTRAINT "User_auth_user_fkey"
FOREIGN KEY ("id") REFERENCES "auth"."users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- Database invariants for values that must never be negative or zero.
ALTER TABLE "Transaction"
ADD CONSTRAINT "Transaction_amountMinor_positive"
CHECK ("amountMinor" > 0);

ALTER TABLE "Transaction"
ADD CONSTRAINT "Transaction_status_consistent"
CHECK (
    (
        "status" = 'PAYMENT_PENDING'
        AND "paymentStatus" = 'PENDING'
        AND "fulfillmentStatus" = 'NOT_STARTED'
    )
    OR (
        "status" = 'PAYMENT_CONFIRMED'
        AND "paymentStatus" = 'SUCCESSFUL'
        AND "fulfillmentStatus" = 'NOT_STARTED'
    )
    OR (
        "status" = 'FULFILLMENT_PENDING'
        AND "paymentStatus" = 'SUCCESSFUL'
        AND "fulfillmentStatus" = 'PENDING'
    )
    OR (
        "status" = 'SUCCESSFUL'
        AND "paymentStatus" = 'SUCCESSFUL'
        AND "fulfillmentStatus" = 'SUCCESSFUL'
    )
    OR (
        "status" = 'FAILED'
        AND (
            "paymentStatus" IN ('FAILED', 'CANCELLED')
            OR "fulfillmentStatus" = 'FAILED'
        )
    )
    OR (
        "status" = 'REFUND_PENDING'
        AND "paymentStatus" = 'SUCCESSFUL'
        AND "fulfillmentStatus" = 'REFUND_PENDING'
    )
    OR (
        "status" = 'REFUNDED'
        AND "paymentStatus" = 'REVERSED'
        AND "fulfillmentStatus" = 'REFUNDED'
    )
);

ALTER TABLE "PaymentAttempt"
ADD CONSTRAINT "PaymentAttempt_attemptNumber_positive"
CHECK ("attemptNumber" > 0);

ALTER TABLE "SaleRecord"
ADD CONSTRAINT "SaleRecord_quantity_positive"
CHECK ("quantity" > 0);

ALTER TABLE "SaleRecord"
ADD CONSTRAINT "SaleRecord_unitPriceMinor_nonnegative"
CHECK ("unitPriceMinor" >= 0);

ALTER TABLE "SaleRecord"
ADD CONSTRAINT "SaleRecord_totalMinor_matches"
CHECK (
    "totalMinor" = "quantity" * "unitPriceMinor"
    AND "totalMinor" >= 0
);

ALTER TABLE "TransactionStatusHistory"
ADD CONSTRAINT "TransactionStatusHistory_status_change"
CHECK ("fromStatus" IS NULL OR "fromStatus" <> "toStatus");

ALTER TABLE "FulfillmentAttempt"
ADD CONSTRAINT "FulfillmentAttempt_completedAt_valid"
CHECK ("completedAt" IS NULL OR "completedAt" >= "attemptedAt");
