-- AlterTable
ALTER TABLE "SpaceFinderVariant" ADD COLUMN     "updatedById" TEXT;

-- AddForeignKey
ALTER TABLE "SpaceFinderVariant" ADD CONSTRAINT "SpaceFinderVariant_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
