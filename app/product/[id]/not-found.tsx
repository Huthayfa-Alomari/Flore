import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export default function ProductNotFound() {
  return (
    <div className="flore-container animate-fade-up py-20 text-center">
      <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-flore-subtle">
        <SearchX className="h-8 w-8 text-flore-primary" aria-hidden="true" />
      </div>
      <h1 className="font-amiri text-3xl font-bold text-flore-text-primary mb-3">
        المنتج غير موجود
      </h1>
      <p className="text-flore-text-secondary mb-8">
        ربما تم نقله أو لم يعد متوفراً في المجموعة
      </p>
      <Link href="/catalog">
        <Button variant="primary">العودة للمجموعة</Button>
      </Link>
    </div>
  )
}
