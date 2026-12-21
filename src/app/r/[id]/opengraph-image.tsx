import { PREVIEW_ALT, PREVIEW_SIZE, previewImage } from "@/lib/reports/preview-image";

export const alt = PREVIEW_ALT;
export const size = PREVIEW_SIZE;
export const contentType = "image/png";

export async function generateStaticParams() {
  return [{ id: "sample" }];
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  return previewImage((await params).id);
}
