import { MAX_IMAGES, MIN_IMAGES } from "@/server/catalog/service";
import { removeProductImageAction, setCoverAction, uploadProductImagesAction } from "@/server/catalog/actions";
import { ActionForm } from "./ActionForm";
import { Empty } from "./ui";

/** Photos of one product: choose the cover, remove, add more. Used by suppliers and by Gloma Online staff. */
export default function ProductPhotos({ product: p, images, canAdd }: { product: { id: string; name: string }; images: { id: string; width: number; height: number }[]; canAdd: boolean }) {
  return (
    <section className="p-card" aria-labelledby="ph-h">
      <h2 id="ph-h">Photos ({images.length} of {MAX_IMAGES})</h2>
      <p className="ph-need" data-ok={images.length >= MIN_IMAGES}>{images.length >= MIN_IMAGES ? `Good: at least ${MIN_IMAGES} photos.` : `Add at least ${MIN_IMAGES} photos: the front, the back or side, and one in use. ${MIN_IMAGES - images.length} more needed.`}</p>
      {images.length === 0 ? <Empty>No photos yet.</Empty> : (
        <ul className="p-photos" style={{ listStyle: "none", padding: 0 }}>
          {images.map((img, i) => (
            <li key={img.id} className="p-photo">
              <img src={`/media/products/${img.id}`} alt={`Photo ${i + 1} of ${p.name}`} width={img.width} height={img.height} loading="lazy" />
              <div className="p-photo__bar">
                {i === 0 ? <span className="s-label">Cover</span> : (
                  <form action={setCoverAction}><input type="hidden" name="imageId" value={img.id} /><input type="hidden" name="productId" value={p.id} /><button type="submit">Make cover</button></form>
                )}
                <form action={removeProductImageAction}><input type="hidden" name="imageId" value={img.id} /><button type="submit" aria-label={`Remove photo ${i + 1}`}>Remove</button></form>
              </div>
            </li>
          ))}
        </ul>
      )}
      {images.length < MAX_IMAGES && canAdd && (
        <div style={{ marginTop: "1rem" }}>
          <ActionForm action={uploadProductImagesAction} success="Photos added." reset>
            <input type="hidden" name="productId" value={p.id} />
            <div className="s-field">
              <label htmlFor="ph-files">Add photos (JPG, PNG or WebP, at least 400 × 400, up to 15 MB each)</label>
              <input id="ph-files" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple />
              <span className="s-field__hint">Saved as high-quality WebP up to 2400 px. Location and camera data are removed.</span>
            </div>
            <div><button className="p-btn p-btn--line" type="submit">Upload photos</button></div>
          </ActionForm>
        </div>
      )}
    </section>
  );
}
