-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "sandbox_id" UUID;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "sandbox_id" UUID;

-- CreateTable
CREATE TABLE "sandboxes" (
    "id" UUID NOT NULL,
    "ip_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sandboxes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sandboxes_expires_at_idx" ON "sandboxes"("expires_at");

-- CreateIndex
CREATE INDEX "orders_sandbox_id_created_at_idx" ON "orders"("sandbox_id", "created_at");

-- CreateIndex
CREATE INDEX "users_sandbox_id_idx" ON "users"("sandbox_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_sandbox_id_fkey" FOREIGN KEY ("sandbox_id") REFERENCES "sandboxes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_sandbox_id_fkey" FOREIGN KEY ("sandbox_id") REFERENCES "sandboxes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
