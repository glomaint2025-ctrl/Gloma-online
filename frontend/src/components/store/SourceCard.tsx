import Link from "next/link";
import ListingDialog from "@/components/seller/ListingDialog";
import ShareTools from "@/components/seller/ShareTools";
import { dialogProduct } from "@/components/seller/dialog-product";
import { Icon } from "@/components/ui/Icons";
import { hasCataloguePage, type DiscoverItem } from "@/server/marketplace/service";
import { rs } from "@/store/item";

const money = (cents: number | null) => (cents === null ? "—" : rs(cents / 100));

/** One product a reseller can pick: photo, what they pay, what it sells for and what they keep. `shop` is null for staff. */
export type SourcePost = { name: string; url: string; price: string; description: string };

export default function SourceCard({ p, shop, showSupplier, priority, post }: { p: DiscoverItem; shop: { id: string; handle: string } | null; showSupplier: boolean; priority: boolean; post?: SourcePost }) {
  const cover = p.images[0];
  const href = hasCataloguePage(p) ? `/shop/${p.slug}` : null;
  const second = p.images[1];
  const photo = cover
    ? <img src={`/media/products/${cover.id}-sm.webp`} alt="" width={cover.width} height={cover.height} loading={priority ? "eager" : "lazy"} decoding="async" />
    : <Icon id="box" size={34} />;
  return (
    <li className="sc" data-out={p.totalStock <= 0}>
      <div className="sc__img">
        {photo}
        {second && <img className="sc__alt" src={`/media/products/${second.id}-sm.webp`} alt="" width={second.width} height={second.height} loading="lazy" decoding="async" />}
        {p.inShop ? <span className="sc__tag sc__tag--in"><Icon id="check" size={13} /> In your shop</span>
          : p.totalStock <= 0 ? <span className="sc__tag">Sold out</span>
            : p.totalStock <= 5 ? <span className="sc__tag">Only {p.totalStock} left</span> : null}
      </div>
      <div className="sc__body">
        <p className="sc__meta">{showSupplier ? p.supplierName : p.categoryName ?? "Other"}</p>
        <h3 className="sc__name">{href ? <Link href={href}>{p.name}</Link> : p.name}</h3>
        <dl className="sc__nums">
          <div><dt>You pay</dt><dd>{money(p.smartFromCents)}</dd></div>
          <div><dt>Sells for</dt><dd>{money(p.recommendedFromCents)}</dd></div>
          <div className="sc__earn"><dt>You earn</dt><dd>{money(p.profitCents)}</dd></div>
        </dl>
        <div className="sc__foot">
          {p.inShop && post ? <ShareTools name={post.name} url={post.url} price={post.price} text={`${post.name}: ${post.price}`} description={post.description} photos={p.images.map((i) => `/media/products/${i.id}`)} label="Post and sell" line />
            : p.inShop && href ? <Link className="s-btn s-btn--line s-btn--sm" href={href}><Icon id="share" size={15} /> Share</Link>
            : p.inShop ? <Link className="s-btn s-btn--line s-btn--sm" href="/seller/products">My products</Link>
              : p.smartFromCents === null ? <span className="sc__soon">Price coming soon</span>
                : shop ? <ListingDialog mode="add" shopId={shop.id} handle={shop.handle} product={dialogProduct(p)} label="Add to my shop" /> : null}
        </div>
      </div>
    </li>
  );
}
