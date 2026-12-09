import { createFileRoute, Outlet } from '@tanstack/react-router'
import { mapDatasetCategoriesSearchSchema } from '@/lib/mapDatasetCategoriesSearchSchema'

export const Route = createFileRoute('/admin/map-dataset-categories')({
  validateSearch: (search) => mapDatasetCategoriesSearchSchema.parse(search),
  ssr: true,
  component: () => <Outlet />,
})
