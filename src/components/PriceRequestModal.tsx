import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MAX_PER_ITEM } from '../data/catalog'
import { submitSamplePriceRequest, type PriceRequestResponse } from '../lib/api'
import {
	byId,
	catById,
	customBeakerSvg,
	inr,
	isCombo,
	isCustom,
	itemCount,
	itemImg,
	itemName,
	itemPrice,
	itemSub,
	onImgError,
	pimg,
	subtotalOf,
	validEmail,
	validMobile,
	type CartItem,
	type Selection,
} from '../lib/helpers'
import Dialog, { CloseX, Tick } from './Dialog'
import { useShop } from './ShopContext'

const PACK_SIZES = ['100g', '250g', '500g', '1kg', '1.5kg', '2kg', '2.5kg', '3kg', '3.5kg', '4kg'] as const

/* Theme-matched custom dropdown for Variant / Flavour / Size inside the modal (stays in <dialog> top-layer) */
function ThemeSelect({
	label,
	value,
	options,
	placeholder,
	allowClear,
	className,
	onChange,
}: {
	label: string
	value: string
	options: readonly string[]
	placeholder?: string
	allowClear?: boolean
	className?: string
	onChange: (val: string) => void
}) {
	const [open, setOpen] = useState(false)
	const [coords, setCoords] = useState<{ top: number; left: number; minWidth: number }>({ top: 0, left: 0, minWidth: 140 })
	const btnRef = useRef<HTMLButtonElement>(null)
	const wrapRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		if (!open) return
		const onDocClick = (e: MouseEvent) => {
			if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
				setOpen(false)
			}
		}
		const onScrollOrResize = () => setOpen(false)
		document.addEventListener('mousedown', onDocClick)
		window.addEventListener('resize', onScrollOrResize)
		return () => {
			document.removeEventListener('mousedown', onDocClick)
			window.removeEventListener('resize', onScrollOrResize)
		}
	}, [open])

	const toggle = () => {
		if (!open && btnRef.current) {
			const rect = btnRef.current.getBoundingClientRect()
			const menuEstHeight = Math.min(230, (options.length + (allowClear && value ? 1 : 0)) * 36 + 12)
			const spaceBelow = window.innerHeight - rect.bottom
			const openUp = spaceBelow < menuEstHeight + 12 && rect.top > spaceBelow
			setCoords({
				top: openUp ? Math.max(8, rect.top - menuEstHeight - 4) : rect.bottom + 4,
				left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 165) - 12)),
				minWidth: Math.max(rect.width, 145),
			})
		}
		setOpen((v) => !v)
	}

	const isPlaceholder = !value && Boolean(placeholder)

	return (
		<div className={`pr-theme-select${className ? ` ${className}` : ''}`} ref={wrapRef}>
			<button
				ref={btnRef}
				type='button'
				className={`pr-theme-select-btn${open ? ' open' : ''}${isPlaceholder ? ' is-placeholder' : ''}`}
				aria-haspopup='listbox'
				aria-expanded={open}
				aria-label={label}
				onClick={toggle}>
				<span>{value || placeholder || ''}</span>
				<svg
					width='13'
					height='13'
					viewBox='0 0 24 24'
					fill='none'
					stroke='currentColor'
					strokeWidth='2.4'
					strokeLinecap='round'
					strokeLinejoin='round'
					aria-hidden='true'
					style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s ease' }}>
					<polyline points='6 9 12 15 18 9' />
				</svg>
			</button>

			{open && (
				<div
					className='pr-theme-select-menu'
					role='listbox'
					aria-label={label}
					style={{ top: coords.top, left: coords.left, minWidth: coords.minWidth }}>
					{allowClear && value && (
						<button
							type='button'
							role='option'
							aria-selected={false}
							className='pr-theme-select-opt pr-theme-select-clear'
							onClick={() => {
								onChange('')
								setOpen(false)
							}}>
							<span>{placeholder || 'Select size'}</span>
						</button>
					)}
					{options.map((opt) => {
						const active = opt === value
						return (
							<button
								key={opt}
								type='button'
								role='option'
								aria-selected={active}
								className={`pr-theme-select-opt${active ? ' active' : ''}`}
								onClick={() => {
									onChange(opt)
									setOpen(false)
								}}>
								<span>{opt}</span>
								{active && (
									<svg width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.8' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
										<polyline points='20 6 9 17 4 12' />
									</svg>
								)}
							</button>
						)
					})}
				</div>
			)}
		</div>
	)
}

export default function PriceRequestModal() {
	const {
		priceRequest,
		closePriceRequest,
		box,
		openProduct,
		openDrawer,
		clearPriceSelect,
		togglePriceSelectId,
		toast,
	} = useShop()
	const { open, mode, selection, selectionItems, nonce } = priceRequest

	const [name, setName] = useState('')
	const [mobile, setMobile] = useState('')
	const [email, setEmail] = useState('')
	const [selList, setSelList] = useState<Selection[]>([])
	const [itemNegotiated, setItemNegotiated] = useState<Record<number, string>>({})
	const [itemSizes, setItemSizes] = useState<Record<number, string>>({})
	const [description, setDescription] = useState('')
	const [bad, setBad] = useState<Record<string, boolean>>({})
	const [err, setErr] = useState('')
	const [busy, setBusy] = useState(false)
	const [done, setDone] = useState<PriceRequestResponse | null>(null)

	useEffect(() => {
		if (!open) return
		setName('')
		setMobile('')
		setEmail('')
		setSelList(mode === 'selection' ? selectionItems : [])
		setItemNegotiated({})
		setItemSizes({})
		setDescription('')
		setBad({})
		setErr('')
		setBusy(false)
		setDone(null)
	}, [open, nonce])

	const singleProduct = mode === 'product' && selection ? byId(selection.pid) : null
	const targetItems: CartItem[] =
		mode === 'product' && selection ? [selection] : mode === 'selection' ? selList : box
	const listedTotal =
		mode === 'product' && singleProduct && selection
			? singleProduct.price * selection.qty
			: mode === 'selection'
			? subtotalOf(selList)
			: subtotalOf(box)
	const totalUnits = targetItems.reduce((sum, item) => sum + itemCount(item), 0)

	const itemNegotiatedNumbers: Array<number | null> = targetItems.map((_, idx) => {
		const raw = (itemNegotiated[idx] || '').trim()
		if (raw === '') return null
		const n = Number(raw)
		return Number.isFinite(n) && n >= 0 ? n : null
	})

	const itemSizeValues: Array<string | null> = targetItems.map((_, idx) => {
		const raw = (itemSizes[idx] || '').trim()
		return raw !== '' ? raw : null
	})

	const hasAnyNegotiated = itemNegotiatedNumbers.some((v) => v !== null)
	const negotiatedTotal = hasAnyNegotiated
		? targetItems.reduce((sum, item, idx) => sum + (itemNegotiatedNumbers[idx] ?? itemPrice(item)), 0)
		: null

	const totalDiffPct =
		negotiatedTotal !== null && listedTotal > 0 ? Math.round(((listedTotal - negotiatedTotal) / listedTotal) * 100) : null

	const setRowNegotiated = (idx: number, val: string) => {
		setItemNegotiated((prev) => ({ ...prev, [idx]: val }))
	}

	const setRowSize = (idx: number, val: string) => {
		setItemSizes((prev) => ({ ...prev, [idx]: val }))
	}

	const updateSelRow = (idx: number, patch: Partial<Selection>) => {
		setSelList((prev) => prev.map((row, k) => (k === idx ? { ...row, ...patch } : row)))
	}

	const removeSelRow = (idx: number) => {
		const removed = selList[idx]
		setSelList((prev) => prev.filter((_, k) => k !== idx))
		const shiftRecord = (prev: Record<number, string>) => {
			const next: Record<number, string> = {}
			Object.entries(prev).forEach(([kStr, v]) => {
				const k = Number(kStr)
				if (k < idx) next[k] = v
				else if (k > idx) next[k - 1] = v
			})
			return next
		}
		setItemNegotiated(shiftRecord)
		setItemSizes(shiftRecord)
		if (removed) togglePriceSelectId(removed.pid)
	}

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault()
		const cleanName = name.trim()
		const cleanMobile = mobile.replace(/\D/g, '').slice(-10)
		const cleanEmail = email.trim()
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
		if (!validEmail(cleanEmail)) {
			nextBad.email = true
			missing.push('a valid email address')
		}

		let badItemPrice = false
		targetItems.forEach((_, idx) => {
			const raw = (itemNegotiated[idx] || '').trim()
			if (raw !== '' && (!Number.isFinite(Number(raw)) || Number(raw) < 0)) {
				nextBad[`neg_${idx}`] = true
				badItemPrice = true
			}
		})
		if (badItemPrice) {
			missing.push('valid negotiated price amounts')
		}

		if (cleanDesc.length < 3) {
			nextBad.description = true
			missing.push('your inquiry / pricing thoughts')
		}
		if (!targetItems.length) {
			setErr('Please select at least 1 product to request pricing for.')
			return
		}

		setBad(nextBad)
		if (missing.length) {
			setErr('Please enter ' + missing.join(', ') + '.')
			return
		}

		const enteredValues = itemNegotiatedNumbers.filter((v): v is number => v !== null)
		const submittedNegotiatedTotal = enteredValues.length > 0 ? enteredValues.reduce((s, v) => s + v, 0) : null
		const apiRequestType: 'product' | 'cart' =
			mode === 'product' || (mode === 'selection' && targetItems.length === 1) ? 'product' : 'cart'

		setErr('')
		setBusy(true)
		try {
			const res = await submitSamplePriceRequest({
				request_type: apiRequestType,
				customer: { name: cleanName, mobile: cleanMobile, email: cleanEmail },
				negotiated_price: submittedNegotiatedTotal,
				description: cleanDesc,
				items: targetItems,
				item_negotiated_prices: itemNegotiatedNumbers,
				item_sizes: itemSizeValues,
			})
			setDone(res)
			if (mode === 'selection') clearPriceSelect()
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
					<span className='pr-head-badge'>
						{mode === 'cart'
							? 'Cart Pricing Inquiry'
							: mode === 'selection'
							? 'Selected Products Inquiry'
							: 'Sample Price Inquiry'}
					</span>
					<h3 id='prTitle'>
						{done
							? 'Request Submitted'
							: mode === 'cart'
							? 'Request Pricing for Your Cart'
							: mode === 'selection'
							? 'Configure Flavours & Request Pricing'
							: 'Request for Price'}
					</h3>
				</div>
				<CloseX />
			</div>

			<div className='dlg-body'>
				{done ? (
					<div className='done pr-done'>
						<Tick />
						<h3 style={{ fontSize: 22, marginBottom: 4 }}>We’ve received your price request</h3>
						<p className='note'>
							Our Gomzi Life Science sales team will send your quote to <b>{email.trim()}</b> and contact you on +91{' '}
							{mobile.replace(/\D/g, '').slice(-10)}.
						</p>
						<div className='ref'>{done.request_id}</div>

						<div className='pr-done-summary'>
							<div>
								<span>Request Type</span>
								<b>
									{targetItems.length > 1 || mode === 'cart'
										? `Multi-Product Inquiry (${targetItems.length} item${targetItems.length > 1 ? 's' : ''})`
										: singleProduct?.name || itemName(targetItems[0])}
								</b>
							</div>
							<div>
								<span>Email</span>
								<b>{email.trim()}</b>
							</div>
							<div>
								<span>Sample Price</span>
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
						{/* Product / Selection / Cart Snapshot */}
						{mode === 'product' && singleProduct && selection ? (
							<div className='pr-product-card pr-product-card-wide'>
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
								<div className='pr-price-negotiate-group'>
									<div className='pr-listed-box'>
										<small>Sample Price</small>
										<strong>{inr(listedTotal)}</strong>
										{selection.qty > 1 && <span>{inr(singleProduct.price)} / pack</span>}
									</div>
									<div className='pr-neg-inline-wrap'>
										<span className='pr-neg-inline-label'>Select Size</span>
										<ThemeSelect
											label='Select size'
											value={itemSizes[0] || ''}
											options={PACK_SIZES}
											placeholder='Select size'
											allowClear
											className='pr-size-select'
											onChange={(v) => setRowSize(0, v)}
										/>
									</div>
									<div className='pr-neg-inline-wrap'>
										<label className='pr-neg-inline-label' htmlFor='pr-single-neg'>
											Target Price According to Size
										</label>
										<div className='mobile-in pr-neg-inline-input'>
											<span>₹</span>
											<input
												id='pr-single-neg'
												type='number'
												min={0}
												step='1'
												placeholder='Target price'
												value={itemNegotiated[0] || ''}
												onChange={(e) => setRowNegotiated(0, e.target.value)}
												className={bad.neg_0 ? 'invalid' : undefined}
											/>
										</div>
									</div>
								</div>
							</div>
						) : mode === 'selection' ? (
							<div className='pr-cart-panel'>
								<div className='pr-cart-panel-head'>
									<div>
										<b>
											{selList.length} selected product{selList.length !== 1 ? 's' : ''}
										</b>
										<span>
											{' '}
											({totalUnits} total sample{totalUnits !== 1 ? 's' : ''})
										</span>
									</div>
									<div className='pr-cart-totals-strip'>
										<div className='pr-listed-total'>
											<small>Sample Total</small>
											<strong>{inr(listedTotal)}</strong>
										</div>
										{hasAnyNegotiated && negotiatedTotal !== null && (
											<div className='pr-listed-total pr-target-total'>
												<small>Your Target Total</small>
												<strong>{inr(negotiatedTotal)}</strong>
												{totalDiffPct !== null && totalDiffPct !== 0 && (
													<span className={`pr-mini-diff${totalDiffPct > 0 ? ' lower' : ' higher'}`}>
														{totalDiffPct > 0 ? `${totalDiffPct}% off` : `+${Math.abs(totalDiffPct)}%`}
													</span>
												)}
											</div>
										)}
									</div>
								</div>

								{selList.length === 0 ? (
									<div className='empty' style={{ padding: '22px 16px' }}>
										<p>No products selected. Click “← Back” to pick products from the catalog.</p>
									</div>
								) : (
									<div className='pr-cart-list'>
										{selList.map((selRow, idx) => {
											const p = byId(selRow.pid)
											const rowPrice = p.price * selRow.qty
											return (
												<div className='pr-cart-item pr-sel-item' key={selRow.pid}>
													<img src={pimg(p)} alt={p.name} onError={onImgError(p)} />
													<div className='pr-cart-item-meta'>
														<div className='pr-cart-item-title'>
															<b>{p.name}</b>
															<span style={{ fontSize: 11.5, color: 'var(--ink-soft)' }}>• {p.pack}</span>
														</div>
														<div className='pr-sel-controls'>
															{p.variants && (
																<ThemeSelect
																	label={`${p.name} ${p.variantLabel || 'option'}`}
																	value={selRow.variant || p.variants[0]}
																	options={p.variants}
																	onChange={(v) => updateSelRow(idx, { variant: v })}
																/>
															)}
															<ThemeSelect
																label={`${p.name} ${p.flavourLabel || 'flavour'}`}
																value={selRow.flavour}
																options={p.flavours}
																onChange={(f) => updateSelRow(idx, { flavour: f })}
															/>
															<div className='qty qty-sm'>
																<button
																	type='button'
																	aria-label='One less'
																	disabled={selRow.qty <= 1}
																	onClick={() => updateSelRow(idx, { qty: Math.max(1, selRow.qty - 1) })}>
																	−
																</button>
																<output>{selRow.qty}</output>
																<button
																	type='button'
																	aria-label='One more'
																	disabled={selRow.qty >= MAX_PER_ITEM}
																	onClick={() => updateSelRow(idx, { qty: Math.min(MAX_PER_ITEM, selRow.qty + 1) })}>
																	+
																</button>
															</div>
														</div>
													</div>
													<div className='pr-cart-item-pricing'>
														<div className='pr-cart-item-price'>
															<small>Sample Price</small>
															<span>{inr(rowPrice)}</span>
														</div>
														<div className='pr-row-field-col'>
															<small className='pr-row-field-label'>Select Size</small>
															<ThemeSelect
																label={`Select size for ${p.name}`}
																value={itemSizes[idx] || ''}
																options={PACK_SIZES}
																placeholder='Select size'
																allowClear
																className='pr-size-select'
																onChange={(v) => setRowSize(idx, v)}
															/>
														</div>
														<div className='pr-row-field-col'>
															<small className='pr-row-field-label'>Target Price According to Size</small>
															<div className='mobile-in pr-row-neg-input'>
																<span>₹</span>
																<input
																	type='number'
																	min={0}
																	step='1'
																	aria-label={`Target price according to size for ${p.name}`}
																	placeholder='Target price'
																	value={itemNegotiated[idx] || ''}
																	onChange={(e) => setRowNegotiated(idx, e.target.value)}
																	className={bad[`neg_${idx}`] ? 'invalid' : undefined}
																/>
															</div>
														</div>
														<button
															type='button'
															className='ci-rm'
															aria-label={`Remove ${p.name}`}
															title='Remove product'
															onClick={() => removeSelRow(idx)}>
															×
														</button>
													</div>
												</div>
											)
										})}
									</div>
								)}
							</div>
						) : (
							<div className='pr-cart-panel'>
								<div className='pr-cart-panel-head'>
									<div>
										<b>
											{box.length} item{box.length > 1 ? 's' : ''} in your cart
										</b>
										<span>
											{' '}
											({totalUnits} total sample{totalUnits > 1 ? 's' : ''})
										</span>
									</div>
									<div className='pr-cart-totals-strip'>
										<div className='pr-listed-total'>
											<small>Sample Total</small>
											<strong>{inr(listedTotal)}</strong>
										</div>
										{hasAnyNegotiated && negotiatedTotal !== null && (
											<div className='pr-listed-total pr-target-total'>
												<small>Your Target Total</small>
												<strong>{inr(negotiatedTotal)}</strong>
												{totalDiffPct !== null && totalDiffPct !== 0 && (
													<span className={`pr-mini-diff${totalDiffPct > 0 ? ' lower' : ' higher'}`}>
														{totalDiffPct > 0 ? `${totalDiffPct}% off` : `+${Math.abs(totalDiffPct)}%`}
													</span>
												)}
											</div>
										)}
									</div>
								</div>

								<div className='pr-cart-list'>
									{box.map((item, idx) => {
										const isC = isCustom(item)
										const thumb = isC ? item.previewUrl || item.attachment || customBeakerSvg : itemImg(item)
										const rowPrice = itemPrice(item)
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
												<div className='pr-cart-item-pricing'>
													<div className='pr-cart-item-price' title='Sample price'>
														<small>Sample Price</small>
														<span>{inr(rowPrice)}</span>
													</div>
													<div className='pr-row-field-col'>
														<small className='pr-row-field-label'>Select Size</small>
														<ThemeSelect
															label={`Select size for ${itemName(item)}`}
															value={itemSizes[idx] || ''}
															options={PACK_SIZES}
															placeholder='Select size'
															allowClear
															className='pr-size-select'
															onChange={(v) => setRowSize(idx, v)}
														/>
													</div>
													<div className='pr-row-field-col'>
														<small className='pr-row-field-label'>Target Price According to Size</small>
														<div className='mobile-in pr-row-neg-input'>
															<span>₹</span>
															<input
																type='number'
																min={0}
																step='1'
																aria-label={`Target price according to size for ${itemName(item)}`}
																placeholder='Target price'
																value={itemNegotiated[idx] || ''}
																onChange={(e) => setRowNegotiated(idx, e.target.value)}
																className={bad[`neg_${idx}`] ? 'invalid' : undefined}
															/>
														</div>
													</div>
												</div>
											</div>
										)
									})}
								</div>
								<div className='pr-cart-keep-note'>
									Your cart products stay saved so you can still order samples to taste anytime.
								</div>
							</div>
						)}

						{/* Client Info & Description */}
						<div className='fields pr-fields-spacious' style={{ marginTop: 20 }}>
							<label className='f'>
								<span>
									Your Name <span className='req-star' aria-hidden='true'>*</span>
								</span>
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
								<span>
									Mobile Number <span className='req-star' aria-hidden='true'>*</span>
								</span>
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
									<span>
										Email Address <span className='req-star' aria-hidden='true'>*</span>
									</span>
									<input
										type='email'
										placeholder='e.g. rahul@yourbrand.com (for sending official price quote)'
										value={email}
										onChange={(e) => setEmail(e.target.value)}
										className={bad.email ? 'invalid' : undefined}
										autoComplete='email'
										required
									/>
								</label>
							</div>

							<div className='full'>
								<label className='f'>
									<span>
										Your Thoughts / Pricing Inquiry <span className='req-star' aria-hidden='true'>*</span>
									</span>
									<textarea
										rows={3}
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
							<p className='err' role='alert' style={{ marginTop: 10 }}>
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
