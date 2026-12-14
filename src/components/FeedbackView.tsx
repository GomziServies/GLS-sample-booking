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

	const setRemarks = (productId: string, remarks: string) => {
		setItems((prev) => prev.map((it) => (it._id === productId ? { ...it, remarks } : it)))
	}

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault()
		if (!booking) return
		const unrated = items.find((it) => !it.rating || it.rating < 1 || it.rating > 5)
		if (unrated) {
			toast(`Please select a star rating for "${unrated.product_name}"`)
			return
		}

		setSubmitting(true)
		try {
			await submitSampleBookingFeedback({
				id: booking._id,
				products: items.map((it) => ({
					_id: it._id,
					product_name: it.product_name,
					rating: it.rating,
					remarks: it.remarks.trim(),
				})),
			})
			setSubmitted(true)
			toast('Thank you! Your sample feedback has been saved.')
		} catch (err: any) {
			toast(err?.message || 'Could not submit feedback. Please try again.')
		} finally {
			setSubmitting(false)
		}
	}

	return (
		<section className='view' style={{ maxWidth: 860, margin: '0 auto', paddingBottom: 48 }}>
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

			{!loading && !error && booking && (
				<>
					{submitted && (
						<div
							style={{
								background: '#f0fdf4',
								border: '1px solid #bbf7d0',
								borderRadius: 14,
								padding: '16px 20px',
								marginBottom: 20,
								display: 'flex',
								flexWrap: 'wrap',
								alignItems: 'center',
								justifyContent: 'space-between',
								gap: 12,
							}}>
							<div>
								<div style={{ fontWeight: 700, color: '#166534', fontSize: 15 }}>
									Feedback Submitted Successfully!
								</div>
								<div style={{ fontSize: 13, color: '#15803d', marginTop: 2 }}>
									Thank you for rating your samples. You can update your rating anytime or browse more products.
								</div>
							</div>
							<button
								type='button'
								className='btn btn-primary'
								onClick={() => {
									location.hash = 'whey'
								}}>
								Browse Products
							</button>
						</div>
					)}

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

											{/* 1-5 Star Rating */}
											<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
												<div
													role='radiogroup'
													aria-label={`Rating for ${prod.product_name}`}
													style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
													onMouseLeave={() => setHoveredStar((p) => ({ ...p, [pid]: 0 }))}>
													{STAR_VALUES.map((star) => {
														const filled = star <= displayStars
														return (
															<button
																key={star}
																type='button'
																aria-label={`${star} star`}
																aria-checked={current.rating === star}
																role='radio'
																onMouseEnter={() => setHoveredStar((p) => ({ ...p, [pid]: star }))}
																onClick={() => setRating(pid, star)}
																style={{
																	background: filled ? '#fef9c3' : '#f8fafc',
																	border: `1px solid ${filled ? '#facc15' : '#e2e8f0'}`,
																	borderRadius: 8,
																	width: 36,
																	height: 36,
																	display: 'inline-flex',
																	alignItems: 'center',
																	justifyContent: 'center',
																	fontSize: 20,
																	lineHeight: 1,
																	color: filled ? '#eab308' : '#cbd5e1',
																	cursor: 'pointer',
																	transition: 'all 0.12s ease',
																}}>
																★
															</button>
														)
													})}
												</div>
												<span style={{ fontSize: 12, fontWeight: 600, color: current.rating ? '#4d7c0f' : '#94a3b8' }}>
													{current.rating ? `${current.rating} / 5 selected` : 'Tap a star to rate'}
												</span>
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
