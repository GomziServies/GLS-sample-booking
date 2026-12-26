import { FREE_SHIP_MIN, MAX_PER_ITEM } from '../data/catalog'
import { byId, couponTotalsOf, customBeakerSvg, inr, isCombo, isCustom, itemCount, itemImg, itemName, itemPrice, itemSub, onImgError, pimg, relatedTo, shipNudge, subtotalOf } from '../lib/helpers'
import CouponBox from './CouponBox'
import Dialog, { CloseX } from './Dialog'
import { useShop } from './ShopContext'

/* Flavour / ratio / texture chips for one cart line. A single option is shown as a fixed chip. */
function OptionChips({ id, label, options, value, onChange }: { id: string; label: string; options: string[]; value: string; onChange: (v: string) => void }) {
	return (
		<div className='ci-opt'>
			<span className='ci-opt-label' id={id}>
				{label}
			</span>
			{options.length > 1 ? (
				<div className='chips' role='radiogroup' aria-labelledby={id}>
					{options.map((o) => (
						<button key={o} type='button' className='chip-opt' role='radio' aria-checked={o === value} onClick={() => o !== value && onChange(o)}>
							{o}
						</button>
					))}
				</div>
			) : (
				<div className='chips'>
					<span className='chip-opt chip-fixed'>{value}</span>
				</div>
			)}
		</div>
	)
}

/* Right-side cart panel. Opens on "Add to cart" and from the header cart button.
   Order: cart lines, totals and checkout, then "You may also like". */
export default function CartDrawer() {
	const { box, drawerOpen, closeDrawer, removeAt, updateAt, quickAdd, openProduct, openCheckout, openCartPriceRequest, coupon } = useShop()
	const sub = subtotalOf(box)
	const count = box.reduce((a, i) => a + itemCount(i), 0)
	const related = relatedTo(box)
	const pricing = couponTotalsOf(box, coupon)
	const freeByCoupon = Boolean(box.length && coupon?.free_order)

	return (
		<Dialog open={drawerOpen} onClose={closeDrawer} labelledBy='drawerTitle' className='drawer'>
			<div className='dlg-head'>
				<h3 id='drawerTitle'>
					Your cart{count ? <span className='drawer-count'>{count}</span> : null}
				</h3>
				<CloseX />
			</div>

			{/* Always shown, also on an empty cart and after free shipping is unlocked */}
			<div className={`drawer-ship${sub >= FREE_SHIP_MIN || freeByCoupon ? ' done' : ''}`}>
				<span>{freeByCoupon ? `New Year Offer (${coupon!.code}) active — free samples & shipping (₹0).` : shipNudge(box)}</span>
				<span className='ship-track'>
					<i style={{ width: freeByCoupon ? '100%' : Math.min(100, (sub / FREE_SHIP_MIN) * 100) + '%' }} />
				</span>
			</div>

			<div className='dlg-body drawer-body'>
				{box.length ? (
					box.map((i, idx) => {
						if (isCombo(i))
							return (
								<div className='ci-row' key={idx}>
									<img src={itemImg(i)} alt='' />
									<div className='ci-main'>
										<div className='ci-top'>
											<h4>{itemName(i)}</h4>
											<button className='ci-rm' type='button' aria-label={`Remove ${itemName(i)}`} onClick={() => removeAt(idx)}>
												×
											</button>
										</div>
										<div className='ci-sub'>{itemSub(i)}</div>
										<div className='ci-bottom'>
											<span />
											<b className='ci-amt'>{inr(itemPrice(i))}</b>
										</div>
									</div>
								</div>
							)
						if (isCustom(i)) {
							const customThumb = i.previewUrl || i.attachment
							return (
								<div className='ci-row' key={`custom-${i.customId || idx}`}>
									{customThumb ? (
										<div className='ci-img' style={{ width: '64px', height: '64px', borderRadius: '12px', overflow: 'hidden', flexShrink: 0, background: '#f0fdf4', display: 'grid', placeItems: 'center', border: '1px solid #bbf7d0' }}>
											<img
												src={customThumb}
												alt={i.name}
												style={{ width: '100%', height: '100%', objectFit: 'cover' }}
												onError={(e) => {
													e.currentTarget.onerror = null
													e.currentTarget.src = customBeakerSvg
												}}
											/>
										</div>
									) : (
										<div className='ci-img' style={{ width: '64px', height: '64px', borderRadius: '12px', background: 'radial-gradient(circle, #dcfce7 0%, #f0fdf4 75%)', border: '1px solid #bbf7d0', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
											<svg width='32' height='32' viewBox='0 0 24 24' fill='none' stroke='#16a34a' strokeWidth='1.9' strokeLinecap='round' strokeLinejoin='round'>
												<path d='M10 2v7.5' />
												<path d='M14 2v7.5' />
												<path d='M8.5 2h7' />
												<path d='M14 9.5a6.5 6.5 0 1 1-4 0v-7.5' />
												<circle cx='12' cy='15' r='1' fill='#16a34a' />
												<circle cx='10' cy='18' r='1' fill='#16a34a' />
												<circle cx='14' cy='18' r='1' fill='#16a34a' />
											</svg>
										</div>
									)}
									<div className='ci-main'>
										<div className='ci-top'>
											<div>
												<div style={{ display: 'inline-block', fontSize: '10px', fontWeight: 700, background: '#e0f2fe', color: '#0369a1', padding: '1px 6px', borderRadius: '4px', marginBottom: '2px' }}>
													Custom Demand
												</div>
												<h4>{i.name}</h4>
												<div className='ci-sub'>{itemSub(i)}</div>
											</div>
											<button className='ci-rm' type='button' aria-label={`Remove ${i.name}`} onClick={() => removeAt(idx)}>
												×
											</button>
										</div>
										{i.notes && (
											<div style={{ fontSize: '11px', color: '#6b7280', fontStyle: 'italic', margin: '4px 0', lineHeight: 1.3 }}>
												“{i.notes.length > 70 ? i.notes.slice(0, 70) + '…' : i.notes}”
											</div>
										)}
										<div className='ci-bottom'>
											<div className='qty qty-sm'>
												<button type='button' aria-label='One less' disabled={i.qty <= 1} onClick={() => updateAt(idx, { qty: i.qty - 1 })}>
													−
												</button>
												<span>{i.qty}</span>
												<button type='button' aria-label='One more' disabled={i.qty >= MAX_PER_ITEM} onClick={() => updateAt(idx, { qty: i.qty + 1 })}>
													+
												</button>
											</div>
											<b className='ci-amt'>{inr(itemPrice(i))}</b>
										</div>
									</div>
								</div>
							)
						}
						const p = byId(i.pid)
						const key = `${i.pid}|${i.variant}|${i.flavour}`
						return (
							<div className='ci-row' key={key}>
								<button className='ci-img' type='button' aria-label={`Details of ${p.name}`} onClick={() => openProduct(p.id)}>
									<img src={pimg(p)} alt='' onError={onImgError(p)} />
								</button>
								<div className='ci-main'>
									<div className='ci-top'>
										<div>
											<h4>{p.name}</h4>
											<div className='ci-sub'>{p.pack}</div>
										</div>
										<button className='ci-rm' type='button' aria-label={`Remove ${p.name}`} onClick={() => removeAt(idx)}>
											×
										</button>
									</div>
									{p.variants && <OptionChips id={`${key}-v`} label={p.variantLabel || 'Option'} options={p.variants} value={i.variant ?? ''} onChange={(v) => updateAt(idx, { variant: v })} />}
									<OptionChips id={`${key}-f`} label={p.flavourLabel || 'Flavour'} options={p.flavours} value={i.flavour} onChange={(f) => updateAt(idx, { flavour: f })} />
									<div className='ci-bottom'>
										<div className='qty qty-sm'>
											<button type='button' aria-label='One less' disabled={i.qty <= 1} onClick={() => updateAt(idx, { qty: i.qty - 1 })}>
												−
											</button>
											<output aria-live='polite'>{i.qty}</output>
											<button type='button' aria-label='One more' disabled={i.qty >= MAX_PER_ITEM} onClick={() => updateAt(idx, { qty: i.qty + 1 })}>
												+
											</button>
										</div>
										<b className='ci-amt'>{inr(itemPrice(i))}</b>
									</div>
								</div>
							</div>
						)
					})
				) : (
					<div className='empty'>
						<p>Your cart is empty.</p>
						<p>Pick a category to add your first sample.</p>
					</div>
				)}

				{box.length > 0 && (
					<div className='drawer-summary'>
						<CouponBox />
						<div className='totals'>
							<div>
								<span>Samples</span>
								<span>{inr(pricing.sub)}</span>
							</div>
							<div>
								<span>Shipping</span>
								<span>{pricing.ship ? inr(pricing.ship) : 'Free'}</span>
							</div>
							{pricing.discount > 0 && (
								<div className='coupon-disc'>
									<span>Coupon ({coupon?.code})</span>
									<span>−{inr(pricing.discount)}</span>
								</div>
							)}
							<div className='grand'>
								<span>Total (incl. GST)</span>
								<span>
									{pricing.discount > 0 && <s className='strike'>{inr(pricing.origTotal)}</s>}
									{inr(pricing.total)}
								</span>
							</div>
						</div>
						<button
							className='btn btn-primary btn-block'
							type='button'
							onClick={() => {
								closeDrawer()
								openCheckout(1)
							}}>
							{pricing.total === 0 ? 'Continue — Free (₹0)' : 'Checkout'}
						</button>
						<button className='btn btn-ghost btn-block' type='button' data-close>
							Continue shopping
						</button>
						<button
							className='btn btn-request-price btn-block'
							type='button'
							onClick={() => {
								closeDrawer()
								openCartPriceRequest()
							}}>
							<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.1' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
								<path d='M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z' />
								<line x1='7' y1='7' x2='7.01' y2='7' />
							</svg>
							Request Pricing
						</button>
					</div>
				)}

				{related.length > 0 && (
					<div className='related'>
						<h4>You may also like</h4>
						<div className='related-grid'>
							{related.map((p) => (
								<div className='rel-card' key={p.id}>
									<button className='rel-img' type='button' aria-label={`Details of ${p.name}`} onClick={() => openProduct(p.id)}>
										<img src={pimg(p)} alt='' loading='lazy' onError={onImgError(p)} />
									</button>
									<b className='rel-name'>{p.name}</b>
									<span className='rel-meta'>
										{p.flavours.length > 1 ? `${p.flavours.length} ${(p.flavourLabel || 'flavour').toLowerCase()}s` : p.flavours[0]}
									</span>
									<span className='rel-price'>{inr(p.price)}</span>
									<button className='btn btn-ghost rel-add' type='button' aria-label={`Add ${p.name} to cart`} onClick={() => quickAdd(p.id)}>
										+ Add
									</button>
								</div>
							))}
						</div>
					</div>
				)}
			</div>
		</Dialog>
	)
}
