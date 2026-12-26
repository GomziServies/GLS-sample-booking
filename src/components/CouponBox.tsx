import { useState } from 'react'
import type { CouponValidation } from '../lib/api'
import { useShop } from './ShopContext'

/**
 * Reusable coupon code input & applied badge for CartDrawer and CheckoutDialog.
 * Validates the code on fg-api before applying so codes and totals stay server-only.
 */
export default function CouponBox({
	onApplied,
	onRemoved,
}: {
	onApplied?: (coupon: CouponValidation) => void
	onRemoved?: () => void
}) {
	const { coupon, applyCoupon, removeCoupon, toast } = useShop()
	const [input, setInput] = useState('')
	const [busy, setBusy] = useState(false)
	const [err, setErr] = useState('')

	async function submitCode(raw: string) {
		const clean = raw.trim().toUpperCase()
		if (!clean) return setErr('Enter a coupon code.')
		setErr('')
		setBusy(true)
		try {
			const res = await applyCoupon(clean)
			setInput('')
			onApplied?.(res)
			toast(`Coupon ${res.code} applied — your sample booking is free (₹0)!`)
		} catch (ex: any) {
			setErr(ex.message || 'Invalid coupon code.')
		} finally {
			setBusy(false)
		}
	}

	if (coupon) {
		return (
			<div className='coupon-applied' role='status'>
				<div className='coupon-applied-info'>
					<span className='coupon-tag'>✓ {coupon.code}</span>
					<small>{coupon.title}</small>
				</div>
				<button
					type='button'
					className='coupon-rm'
					onClick={() => {
						removeCoupon()
						setErr('')
						onRemoved?.()
					}}>
					Remove
				</button>
			</div>
		)
	}

	return (
		<div className='coupon-box'>
			<div className='coupon-row'>
				<input
					type='text'
					aria-label='Coupon code'
					placeholder='Enter coupon code'
					value={input}
					onChange={(e) => {
						setInput(e.target.value.toUpperCase())
						if (err) setErr('')
					}}
					onKeyDown={(e) => {
						if (e.key === 'Enter') {
							e.preventDefault()
							submitCode(input)
						}
					}}
					disabled={busy}
				/>
				<button type='button' className='btn btn-ghost coupon-apply' disabled={busy} onClick={() => submitCode(input)}>
					{busy ? 'Applying…' : 'Apply'}
				</button>
			</div>
			{err && (
				<p className='err coupon-err' role='alert'>
					{err}
				</p>
			)}
		</div>
	)
}
