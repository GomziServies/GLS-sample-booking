import { useEffect, useState, type FormEvent } from 'react'
import { submitSamplePriceRequest, type PriceRequestResponse } from '../lib/api'
import { byId, catById, customBeakerSvg, inr, isCombo, isCustom, itemCount, itemImg, itemName, itemPrice, itemSub, onImgError, pimg, subtotalOf, validMobile, type CartItem } from '../lib/helpers'
import Dialog, { CloseX, Tick } from './Dialog'
import { useShop } from './ShopContext'

export default function PriceRequestModal() {
	const { priceRequest, closePriceRequest, box, openProduct, openDrawer, toast } = useShop()
	const { open, mode, selection, nonce } = priceRequest

	const [name, setName] = useState('')
	const [mobile, setMobile] = useState('')
	const [negotiatedPrice, setNegotiatedPrice] = useState('')
	const [description, setDescription] = useState('')
	const [bad, setBad] = useState<Record<string, boolean>>({})
	const [err, setErr] = useState('')
	const [busy, setBusy] = useState(false)
	const [done, setDone] = useState<PriceRequestResponse | null>(null)

	useEffect(() => {
		if (!open) return
		setName('')
		setMobile('')
		setNegotiatedPrice('')
		setDescription('')
		setBad({})
		setErr('')
		setBusy(false)
		setDone(null)
	}, [open, nonce])

	const singleProduct = mode === 'product' && selection ? byId(selection.pid) : null
	const targetItems: CartItem[] = mode === 'product' && selection ? [selection] : box
	const listedTotal = mode === 'product' && singleProduct && selection ? singleProduct.price * selection.qty : subtotalOf(box)
	const totalUnits = targetItems.reduce((sum, item) => sum + itemCount(item), 0)

	const parsedNegotiated = negotiatedPrice.trim() !== '' ? Number(negotiatedPrice) : null
	const diff = parsedNegotiated !== null && Number.isFinite(parsedNegotiated) && listedTotal > 0 ? listedTotal - parsedNegotiated : null
	const diffPct = diff !== null && listedTotal > 0 ? Math.round((diff / listedTotal) * 100) : null

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault()
		const cleanName = name.trim()
		const cleanMobile = mobile.replace(/\D/g, '').slice(-10)
		const cleanDesc = description.trim()
		const nextBad: Record<string, boolean> = {}
		const missing: string[] = []

		if (cleanName.length < 2) {
			nextBad.name = true
			missing.push('your name')
		}
		if (!validMobile(cleanMobile)) {
			nextBad.mobile = true
			missing.push('a valid 10-digit mobile number')
		}
		if (cleanDesc.length < 3) {
			nextBad.description = true
			missing.push('your inquiry / pricing thoughts')
		}
		if (negotiatedPrice.trim() !== '' && (!Number.isFinite(Number(negotiatedPrice)) || Number(negotiatedPrice) < 0)) {
			nextBad.negotiated = true
			missing.push('a valid negotiated price')
		}
		if (!targetItems.length) {
			setErr('No products found to request pricing for.')
			return
		}

		setBad(nextBad)
		if (missing.length) {
			setErr('Please enter ' + missing.join(', ') + '.')
			return
		}

		setErr('')
		setBusy(true)
		try {
			const res = await submitSamplePriceRequest({
				request_type: mode,
				customer: { name: cleanName, mobile: cleanMobile },
				negotiated_price: parsedNegotiated,
				description: cleanDesc,
				items: targetItems,
			})
			setDone(res)
			toast(`Price request ${res.request_id} submitted!`)
		} catch (ex: any) {
			setErr(ex?.message || 'Could not submit your request. Please try again.')
		} finally {
			setBusy(false)
		}
	}

	const goBack = () => {
		closePriceRequest()
		if (mode === 'product' && singleProduct) {
			openProduct(singleProduct.id)
		} else if (mode === 'cart') {
			openDrawer()
		}
	}

	return (
		<Dialog open={open} onClose={closePriceRequest} labelledBy='prTitle' className='pr-dialog'>
			<div className='dlg-head'>
				<div className='pr-head-title'>
					<span className='pr-head-badge'>{mode === 'cart' ? 'Cart Pricing Inquiry' : 'Sample Price Inquiry'}</span>
					<h3 id='prTitle'>{done ? 'Request Submitted' : mode === 'cart' ? 'Request Pricing for Your Cart' : 'Request for Price'}</h3>
				</div>
				<CloseX />
			</div>

			<div className='dlg-body'>
				{done ? (
					<div className='done pr-done'>
						<Tick />
						<h3 style={{ fontSize: 22, marginBottom: 4 }}>We’ve received your price request</h3>
						<p className='note'>Our Gomzi Life Science sales team will contact you shortly on +91 {mobile.replace(/\D/g, '').slice(-10)}.</p>
						<div className='ref'>{done.request_id}</div>

						<div className='pr-done-summary'>
							<div>
								<span>Request Type</span>
								<b>{done.request_type === 'cart' ? `Cart Inquiry (${targetItems.length} item${targetItems.length > 1 ? 's' : ''})` : singleProduct?.name || 'Product Inquiry'}</b>
							</div>
							<div>
								<span>Website Listed Price</span>
								<b>{inr(done.listed_total)}</b>
							</div>
							{done.negotiated_price !== null && done.negotiated_price !== undefined && (
								<div>
									<span>Your Proposed Price</span>
									<b style={{ color: 'var(--lime-deep)' }}>{inr(done.negotiated_price)}</b>
								</div>
							)}
						</div>

						{mode === 'cart' && (
							<p className='note' style={{ marginTop: 14 }}>
								Your {totalUnits} sample{totalUnits > 1 ? 's' : ''} are still kept in your cart in case you’d like to order and taste them right away.
							</p>
						)}
					</div>
				) : (
					<form id='prForm' onSubmit={handleSubmit} noValidate>
						{/* Product / Cart Snapshot */}
						{mode === 'product' && singleProduct && selection ? (
							<div className='pr-product-card'>
								<div className='pr-product-thumb'>
									<img src={pimg(singleProduct)} alt={singleProduct.name} onError={onImgError(singleProduct)} />
								</div>
								<div className='pr-product-info'>
									<span className='pr-cat-label'>
										{catById(singleProduct.cat).name} • {singleProduct.pack}
									</span>
									<h4>{singleProduct.name}</h4>
									<div className='pr-option-pills'>
										{selection.variant && <span>{selection.variant}</span>}
										<span>{selection.flavour}</span>
										<span>Qty: {selection.qty}</span>
									</div>
								</div>
								<div className='pr-listed-box'>
									<small>Website Price</small>
									<strong>{inr(listedTotal)}</strong>
									{selection.qty > 1 && <span>{inr(singleProduct.price)} / pack</span>}
								</div>
							</div>
						) : (
							<div className='pr-cart-panel'>
								<div className='pr-cart-panel-head'>
									<div>
										<b>{box.length} item{box.length > 1 ? 's' : ''} in your cart</b>
										<span> ({totalUnits} total sample{totalUnits > 1 ? 's' : ''})</span>
									</div>
									<div className='pr-listed-total'>
										<small>Website Total</small>
										<strong>{inr(listedTotal)}</strong>
									</div>
								</div>
								<div className='pr-cart-list'>
									{box.map((item, idx) => {
										const isC = isCustom(item)
										const thumb = isC ? item.previewUrl || item.attachment || customBeakerSvg : itemImg(item)
										return (
											<div className='pr-cart-item' key={idx}>
												<img
													src={thumb}
													alt=''
													onError={(e) => {
														e.currentTarget.onerror = null
														e.currentTarget.src = customBeakerSvg
													}}
												/>
												<div className='pr-cart-item-meta'>
													<div className='pr-cart-item-title'>
														{isC && <span className='pr-mini-tag'>Custom</span>}
														{isCombo(item) && <span className='pr-mini-tag pr-mini-tag-amber'>Combo</span>}
														<b>{itemName(item)}</b>
													</div>
													<p>{itemSub(item)}</p>
												</div>
												<div className='pr-cart-item-price'>{inr(itemPrice(item))}</div>
											</div>
										)
									})}
								</div>
								<div className='pr-cart-keep-note'>
									Your cart products stay saved so you can still order samples to taste anytime.
								</div>
							</div>
						)}

						{/* Client Info & Negotiation Form */}
						<div className='fields' style={{ marginTop: 18 }}>
							<label className='f'>
								Your Name *
								<input
									type='text'
									placeholder='e.g. Rahul Patel'
									value={name}
									onChange={(e) => setName(e.target.value)}
									className={bad.name ? 'invalid' : undefined}
									autoComplete='name'
									required
								/>
							</label>

							<label className='f'>
								Mobile Number *
								<div className='mobile-in'>
									<span>+91</span>
									<input
										type='tel'
										inputMode='numeric'
										maxLength={10}
										placeholder='9876543210'
										value={mobile}
										onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
										className={bad.mobile ? 'invalid' : undefined}
										autoComplete='tel-national'
										required
									/>
								</div>
							</label>

							<div className='full'>
								<label className='f'>
									Negotiated / Target Price (₹) <span className='opt'>(optional)</span>
									<div className='pr-price-input-row'>
										<div className='mobile-in' style={{ flex: 1 }}>
											<span>₹</span>
											<input
												type='number'
												min={0}
												step='1'
												placeholder={`Listed at ${inr(listedTotal)} — enter your expected price`}
												value={negotiatedPrice}
												onChange={(e) => setNegotiatedPrice(e.target.value)}
												className={bad.negotiated ? 'invalid' : undefined}
											/>
										</div>
										{diffPct !== null && parsedNegotiated !== null && parsedNegotiated > 0 && (
											<span className={`pr-diff-pill${diffPct > 0 ? ' lower' : diffPct < 0 ? ' higher' : ''}`}>
												{diffPct > 0 ? `${diffPct}% below listed` : diffPct < 0 ? `${Math.abs(diffPct)}% above listed` : 'Matches listed'}
											</span>
										)}
									</div>
								</label>
							</div>

							<div className='full'>
								<label className='f'>
									Your Thoughts / Pricing Inquiry *
									<textarea
										rows={4}
										placeholder='Share what you want to inquire about — expected bulk order quantity, negotiated price expectation, packaging or flavour requirements...'
										value={description}
										onChange={(e) => setDescription(e.target.value)}
										className={bad.description ? 'invalid' : undefined}
										required
									/>
								</label>
							</div>
						</div>

						{err && (
							<p className='err' role='alert' style={{ marginTop: 12 }}>
								{err}
							</p>
						)}
					</form>
				)}
			</div>

			<div className='dlg-foot'>
				{done ? (
					<button className='btn btn-primary' type='button' onClick={closePriceRequest}>
						Done
					</button>
				) : (
					<>
						<button className='btn btn-ghost' type='button' onClick={goBack} style={{ marginRight: 'auto' }}>
							← Back
						</button>
						<button className='btn btn-ghost' type='button' onClick={closePriceRequest}>
							Cancel
						</button>
						<button className='btn btn-primary' type='submit' form='prForm' disabled={busy}>
							{busy ? <span className='spinner' aria-hidden='true' /> : null}
							{busy ? 'Submitting…' : 'Submit Price Request'}
						</button>
					</>
				)}
			</div>
		</Dialog>
	)
}
