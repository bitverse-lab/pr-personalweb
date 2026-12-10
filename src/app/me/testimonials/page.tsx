import MePageHeader from "@/components/me/MePageHeader";
import TestimonialManager from "@/components/me/testimonials/TestimonialManager";
import { getMyTestimonials } from "@/features/testimonials/actions";

export default async function TestimonialsPage() {
  const items = await getMyTestimonials();
  return (
    <div className="container-fluid py-4 px-4">
      <MePageHeader title="Testimoni" description="Kata-kata baik dari orang yang pernah bekerja denganmu. Yang terbit tampil di beranda publik." />
      <TestimonialManager items={items} />
    </div>
  );
}
