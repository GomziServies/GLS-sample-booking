import { useEffect, useState, type FormEvent } from 'react'
import { PRODUCTS, type Product } from '../data/catalog'
import {
	getSampleBookingForFeedback,
	submitSampleBookingFeedback,
	type SampleBookingFeedbackData,
} from '../lib/api'
import { byId, inr, onImgError, pimg } from '../lib/helpers'
import { goHome } from './Layout'
import { useShop } from './ShopContext'

type ProductFeedbackInput = {
	_id: string
	product_name: string
	rating: number
	remarks: string
}

const STAR_VALUES = [1, 2, 3, 4, 5] as const

function findCatalogProduct(productCode?: string, productName?: string): Product | undefined {
	if (productCode) {
		const byCode = byId(productCode)
		if (byCode) return byCode
	}
	const clean = String(productName || '')
		.trim()
		.toLowerCase()
	if (!clean) return undefined
	return (
		PRODUCTS.find((p) => p.name.trim().toLowerCase() === clean) ||
		PRODUCTS.find(
			(p) =>
				clean.includes(p.name.trim().toLowerCase()) ||
				p.name.trim().toLowerCase().includes(clean)
		)
	)
}

export default function FeedbackView({ bookingId }: { bookingId: string }) {
	const { toast } = useShop()
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState('')
	const [booking, setBooking] = useState<SampleBookingFeedbackData | null>(null)
	const [items, setItems] = useState<ProductFeedbackInput[]>([])
	const [hoveredStar, setHoveredStar] = useState<Record<string, number>>({})
	const [submitting, setSubmitting] = useState(false)
	const [submitted, setSubmitted] = useState(false)
	const [showSuccessToast, setShowSuccessToast] = useState(false)

	useEffect(() => {
		setShowSuccessToast(false)
	}, [bookingId])

	useEffect(() => {
		if (!showSuccessToast) return
		const timer = setTimeout(() => setShowSuccessToast(false), 4500)
		return () => clearTimeout(timer)
	}, [showSuccessToast])

	useEffect(() => {
		let cancelled = false
		if (!bookingId) {
			setError('Invalid or missing feedback link. Please check the link shared by our team.')
			setLoading(false)
			return
		}
		setLoading(true)
		setError('')
		setSubmitted(false)

		getSampleBookingForFeedback(bookingId)
			.then((data) => {
				if (cancelled) return
				setBooking(data)
				const mapped = (data.products || []).map((p, idx) => ({
					_id: p._id ? String(p._id) : String(idx),
					product_name: p.product_name || 'Sample Product',
					rating: Number(p.rating) > 0 ? Number(p.rating) : 0,
					remarks: p.remarks || '',
				}))
				setItems(mapped)
			})
			.catch((err: any) => {
				if (!cancelled) setError(err?.message || 'Unable to load sample order.')
			})
			.finally(() => {
				if (!cancelled) setLoading(false)
			})

		return () => {
			cancelled = true
		}
	}, [bookingId])

	const setRating = (productId: string, rating: number) => {
		setItems((prev) => prev.map((it) => (it._id === productId ? { ...it, rating } : it)))
	}

	const handleRatingInputChange = (productId: string, raw: string) => {
		if (raw.trim() === '') {
			setRating(productId, 0)
			return
		}
		const parsed = Number(raw)
		if (!Number.isFinite(parsed)) return
		const clamped = Math.max(0, Math.min(5, Math.round(parsed * 10) / 10))
		setRating(productId, clamped)
	}

	const setRemarks = (productId: string, remarks: string) => {
		setItems((prev) => prev.map((it) => (it._id === productId ? { ...it, remarks } : it)))
	}

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault()
		if (!booking) return
		const unrated = items.find((it) => !Number.isFinite(it.rating) || it.rating < 1 || it.rating > 5)
		if (unrated) {
			toast(`Please enter a rating between 1 and 5 for "${unrated.product_name}"`)
			return
		}

		setSubmitting(true)
		try {
			await submitSampleBookingFeedback({
				id: booking._id,
				products: items.map((it) => ({
					_id: it._id,
					product_name: it.product_name,
					rating: Math.round(it.rating * 10) / 10,
					remarks: it.remarks.trim(),
				})),
			})
			setSubmitted(true)
			setShowSuccessToast(true)
			window.scrollTo({ top: 0, behavior: 'smooth' })
			toast('Thank you! Your sample feedback has been saved.')
		} catch (err: any) {
			toast(err?.message || 'Could not submit feedback. Please try again.')
		} finally {
			setSubmitting(false)
		}
	}

	return (
		<section className='view' style={{ maxWidth: 860, margin: '0 auto', paddingBottom: 48 }}>
			{showSuccessToast && (
				<div
					role='status'
					aria-live='polite'
					style={{
						position: 'fixed',
						top: 20,
						right: 20,
						zIndex: 9999,
						maxWidth: 'calc(100vw - 32px)',
						minWidth: 280,
						display: 'flex',
						alignItems: 'center',
						gap: 12,
						padding: '14px 16px',
						borderRadius: 12,
						background: '#166534',
						color: '#ffffff',
						boxShadow: '0 12px 30px rgba(0, 0, 0, 0.22)',
						border: '1px solid #22c55e',
					}}
				>
					<span
						style={{
							width: 28,
							height: 28,
							borderRadius: '50%',
							background: '#22c55e',
							color: '#ffffff',
							display: 'inline-flex',
							alignItems: 'center',
							justifyContent: 'center',
							fontWeight: 700,
							fontSize: 15,
							flexShrink: 0,
						}}
					>
						✓
					</span>
					<div style={{ flex: 1 }}>
						<div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3 }}>
							Rating Submitted Successfully!
						</div>
						<div style={{ fontSize: 12.5, opacity: 0.92, marginTop: 2 }}>
							Thank you for your rating &amp; valuable feedback.
						</div>
					</div>
					<button
						type='button'
						onClick={() => setShowSuccessToast(false)}
						aria-label='Close notification'
						style={{
							background: 'transparent',
							border: 'none',
							color: '#ffffff',
							fontSize: 18,
							lineHeight: 1,
							cursor: 'pointer',
							padding: '2px 6px',
							opacity: 0.85,
						}}
					>
						×
					</button>
				</div>
			)}
			<div className='page-head'>
				<h1 className='bar'>Sample Trial Feedback</h1>
				<p className='lede'>
					{booking?.customer_name
						? `Hi ${booking.customer_name}, rate the sample products you received and share your feedback.`
						: 'Rate the samples you received and share your formulation feedback with the Gomzi Life Science team.'}
				</p>
			</div>

			{loading && (
				<div
					style={{
						background: '#ffffff',
						border: '1px solid #e2e8f0',
						borderRadius: 16,
						padding: 32,
						textAlign: 'center',
						color: '#64748b',
						fontSize: 15,
					}}>
					Loading your sample products...
				</div>
			)}

			{!loading && error && (
				<div
					style={{
						background: '#fef2f2',
						border: '1px solid #fecaca',
						borderRadius: 16,
						padding: 28,
						textAlign: 'center',
					}}>
					<h3 style={{ margin: '0 0 8px', color: '#991b1b', fontSize: 18 }}>Unable to Open Feedback Form</h3>
					<p style={{ margin: '0 0 18px', color: '#b91c1c', fontSize: 14 }}>{error}</p>
					<button
						type='button'
						className='btn btn-primary'
						onClick={() => {
							location.hash = 'whey'
						}}>
						Browse Sample Catalog
					</button>
				</div>
			)}

			{!loading && !error && booking && submitted && (
				<div
					style={{
						background: '#ffffff',
						border: '1px solid #bbf7d0',
						borderRadius: 20,
						padding: '36px 24px',
						textAlign: 'center',
						boxShadow: '0 8px 28px rgba(22, 101, 52, 0.08)',
					}}>
					<div
						style={{
							width: 64,
							height: 64,
							borderRadius: '50%',
							background: '#dcfce7',
							border: '2px solid #22c55e',
							color: '#166534',
							display: 'inline-flex',
							alignItems: 'center',
							justifyContent: 'center',
							fontSize: 30,
							fontWeight: 800,
							marginBottom: 16,
						}}>
						✓
					</div>
					<h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 800, color: '#166534' }}>
						Thank You for Your Feedback!
					</h2>
					<p style={{ margin: '0 auto 20px', maxWidth: 520, fontSize: 15, color: '#475569', lineHeight: 1.55 }}>
						{booking.customer_name ? `Thank you, ${booking.customer_name}! ` : ''}
						Your sample review has been submitted successfully. Our Gomzi Life Science team truly appreciates your
						valuable feedback.
					</p>

					{items.length > 0 && (
						<div
							style={{
								background: '#f8fafc',
								border: '1px solid #e2e8f0',
								borderRadius: 14,
								padding: '14px 16px',
								margin: '0 auto 24px',
								maxWidth: 520,
								display: 'flex',
								flexDirection: 'column',
								gap: 8,
								textAlign: 'left',
							}}>
							<div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
								Submitted Ratings Summary
							</div>
							{items.map((it) => (
								<div
									key={it._id}
									style={{
										display: 'flex',
										alignItems: 'center',
										justifyContent: 'space-between',
										gap: 12,
										fontSize: 14,
										color: '#0f172a',
									}}>
									<span style={{ fontWeight: 600 }}>{it.product_name}</span>
									<span
										style={{
											background: '#fef9c3',
											border: '1px solid #facc15',
											color: '#854d0e',
											borderRadius: 999,
											padding: '2px 10px',
											fontSize: 13,
											fontWeight: 700,
											whiteSpace: 'nowrap',
										}}>
										{Number(it.rating.toFixed(1))} ★
									</span>
								</div>
							))}
						</div>
					)}

					<div
						style={{
							display: 'flex',
							flexWrap: 'wrap',
							alignItems: 'center',
							justifyContent: 'center',
							gap: 12,
						}}>
						<button type='button' className='btn btn-ghost' onClick={() => setSubmitted(false)}>
							← Back to Review
						</button>
						<button type='button' className='btn btn-primary' onClick={goHome}>
							Go to Home
						</button>
					</div>
				</div>
			)}

			{!loading && !error && booking && !submitted && (
				<>
					<form onSubmit={handleSubmit}>
						<div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
							{(booking.products || []).map((prod, idx) => {
								const pid = prod._id ? String(prod._id) : String(idx)
								const current = items.find((i) => i._id === pid) || {
									_id: pid,
									product_name: prod.product_name,
									rating: 0,
									remarks: '',
								}
								const catalogProduct = findCatalogProduct(prod.product_code, prod.product_name)
								const activeHover = hoveredStar[pid] || 0
								const displayStars = activeHover || current.rating
								const metaParts = [
									prod.flavour ? `Flavour: ${prod.flavour}` : '',
									prod.variant ? `Variant: ${prod.variant}` : '',
									prod.pack ? `Pack: ${prod.pack}` : '',
									prod.quantity ? `Qty: ${prod.quantity}` : '',
									prod.price !== undefined && prod.price !== null && Number(prod.price) > 0
										? `Price: ${inr(Number(prod.price))}`
										: '',
								].filter(Boolean)

								return (
									<div
										key={pid}
										style={{
											background: '#ffffff',
											border: '1px solid #e2e8f0',
											borderRadius: 16,
											padding: '18px 20px',
											boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
										}}>
										<div
											style={{
												display: 'flex',
												flexWrap: 'wrap',
												alignItems: 'flex-start',
												justifyContent: 'space-between',
												gap: 14,
												marginBottom: 14,
											}}>
											<div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: '1 1 280px' }}>
												{catalogProduct ? (
													<img
														src={pimg(catalogProduct)}
														alt={prod.product_name || catalogProduct.name}
														onError={onImgError(catalogProduct)}
														style={{
															width: 72,
															height: 72,
															borderRadius: 12,
															objectFit: 'cover',
															border: '1px solid #e2e8f0',
															background: '#f8fafc',
															flexShrink: 0,
														}}
													/>
												) : (
													<div
														style={{
															width: 72,
															height: 72,
															borderRadius: 12,
															border: '1px solid #e2e8f0',
															background: '#f1f5f9',
															display: 'flex',
															alignItems: 'center',
															justifyContent: 'center',
															fontWeight: 800,
															fontSize: 18,
															color: '#5E9A1F',
															flexShrink: 0,
														}}>
														{(prod.product_name || 'SP').slice(0, 2).toUpperCase()}
													</div>
												)}
												<div style={{ minWidth: 0 }}>
													<div style={{ fontSize: 12, fontWeight: 700, color: '#5E9A1F', textTransform: 'uppercase' }}>
														Sample #{idx + 1}
														{prod.bundle ? ` • ${prod.bundle}` : ''}
													</div>
													<h3 style={{ margin: '4px 0 0', fontSize: 17, fontWeight: 700, color: '#0f172a' }}>
														{prod.product_name || 'Sample Product'}
													</h3>
													{metaParts.length > 0 && (
														<div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
															{metaParts.join('  •  ')}
														</div>
													)}
												</div>
											</div>

											{/* 1-5 Star Rating (supports decimals like 2.5, 4.1) */}
											<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
												<div
													role='radiogroup'
													aria-label={`Rating for ${prod.product_name}`}
													style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
													onMouseLeave={() => setHoveredStar((p) => ({ ...p, [pid]: 0 }))}>
													{STAR_VALUES.map((star) => {
														const fillRatio = Math.max(0, Math.min(1, displayStars - (star - 1)))
														return (
															<button
																key={star}
																type='button'
																aria-label={`${star} star`}
																aria-checked={Math.round(current.rating) === star}
																role='radio'
																onMouseEnter={() => setHoveredStar((p) => ({ ...p, [pid]: star }))}
																onClick={() => setRating(pid, star)}
																style={{
																	background: fillRatio === 1 ? '#fef9c3' : '#f8fafc',
																	border: `1px solid ${fillRatio === 1 ? '#facc15' : '#e2e8f0'}`,
																	borderRadius: 8,
																	width: 36,
																	height: 36,
																	display: 'inline-flex',
																	alignItems: 'center',
																	justifyContent: 'center',
																	fontSize: 20,
																	lineHeight: 1,
																	cursor: 'pointer',
																	transition: 'all 0.12s ease',
																}}>
																<span style={{ position: 'relative', display: 'inline-block', lineHeight: 1 }}>
																	<span style={{ color: '#cbd5e1' }}>★</span>
																	{fillRatio > 0 && (
																		<span
																			style={{
																				position: 'absolute',
																				left: 0,
																				top: 0,
																				overflow: 'hidden',
																				width: `${fillRatio * 100}%`,
																				color: '#eab308',
																				whiteSpace: 'nowrap',
																			}}>
																			★
																		</span>
																	)}
																</span>
															</button>
														)
													})}
												</div>
												<div
													style={{
														display: 'flex',
														alignItems: 'center',
														justifyContent: 'flex-end',
														flexWrap: 'wrap',
														gap: 8,
														marginTop: 2,
													}}>
													<label
														style={{
															display: 'inline-flex',
															alignItems: 'center',
															gap: 4,
															padding: '3px 9px',
															borderRadius: 8,
															border: `1px solid ${current.rating ? '#84cc16' : '#cbd5e1'}`,
															background: '#ffffff',
															boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
														}}>
														<span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>Rating</span>
														<input
															type='number'
															min={1}
															max={5}
															step={0.1}
															placeholder='4.5'
															value={current.rating > 0 ? current.rating : ''}
															onChange={(e) => handleRatingInputChange(pid, e.target.value)}
															aria-label={`Exact decimal rating for ${prod.product_name}`}
															style={{
																width: 48,
																padding: '2px 2px',
																border: 'none',
																outline: 'none',
																fontSize: 13,
																fontWeight: 700,
																textAlign: 'center',
																color: '#0f172a',
																background: 'transparent',
															}}
														/>
														<span style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>/ 5</span>
													</label>
													<span style={{ fontSize: 12, fontWeight: 600, color: current.rating ? '#4d7c0f' : '#94a3b8' }}>
														{current.rating ? `${Number(current.rating.toFixed(1))} ★ selected` : 'Tap star or type'}
													</span>
												</div>
											</div>
										</div>

										<div>
											<label
												htmlFor={`remarks-${pid}`}
												style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
												Your Feedback / Remarks (Optional)
											</label>
											<textarea
												id={`remarks-${pid}`}
												rows={2}
												placeholder='Share feedback on taste, mixability, flavour strength, or changes needed...'
												value={current.remarks}
												onChange={(e) => setRemarks(pid, e.target.value)}
												style={{
													width: '100%',
													boxSizing: 'border-box',
													padding: '10px 12px',
													borderRadius: 10,
													border: '1px solid #cbd5e1',
													fontSize: 14,
													fontFamily: 'inherit',
													resize: 'vertical',
												}}
											/>
										</div>
									</div>
								)
							})}
						</div>

						{items.length > 0 && (
							<div
								style={{
									marginTop: 22,
									display: 'flex',
									flexWrap: 'wrap',
									alignItems: 'center',
									justifyContent: 'space-between',
									gap: 12,
								}}>
								<button type='button' className='btn btn-ghost' onClick={goHome}>
									← Back to Sample Catalog
								</button>
								<button type='submit' className='btn btn-primary' disabled={submitting}>
									{submitting ? 'Submitting Feedback...' : submitted ? 'Update Feedback' : 'Submit Feedback'}
								</button>
							</div>
						)}
					</form>
				</>
			)}
		</section>
	)
}
