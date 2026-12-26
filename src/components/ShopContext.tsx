import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { validateSampleCoupon, type CouponValidation } from '../lib/api'
import { defaultSel, isValidItem, mergeSel, updateItem, type CartItem, type CustomDemandItem, type Selection } from '../lib/helpers'

interface Shop {
	box: CartItem[]
	addSel: (sel: Selection) => void
	quickAdd: (pid: string) => void
	updateAt: (idx: number, patch: Partial<Selection> & { qty?: number }) => void
	drawerOpen: boolean
	openDrawer: () => void
	closeDrawer: () => void
	addCombo: (item: CartItem) => void
	addCustom: (item: CustomDemandItem) => void
	removeAt: (idx: number) => void
	clearBox: () => void
	toast: (msg: string) => void
	toastMsg: string
	toastShown: boolean
	productId: string | null
	openProduct: (id: string) => void
	closeProduct: () => void
	comboOpen: boolean
	setComboOpen: (v: boolean) => void
	customModalOpen: boolean
	setCustomModalOpen: (v: boolean) => void
	checkout: { open: boolean; step: number; nonce: number }
	openCheckout: (step: number) => void
	closeCheckout: () => void
	priceSelectMode: boolean
	setPriceSelectMode: (v: boolean) => void
	priceSelectIds: string[]
	togglePriceSelectId: (pid: string) => void
	clearPriceSelect: () => void
	priceRequest: { open: boolean; mode: 'product' | 'cart' | 'selection'; selection: Selection | null; selectionItems: Selection[]; nonce: number }
	openProductPriceRequest: (sel: Selection) => void
	openCartPriceRequest: () => void
	openSelectionPriceRequest: () => void
	closePriceRequest: () => void
	coupon: CouponValidation | null
	applyCoupon: (code: string) => Promise<CouponValidation>
	removeCoupon: () => void
	termsOpen: boolean
	setTermsOpen: (v: boolean) => void
}

const ShopCtx = createContext<Shop>(null!)
export const useShop = () => useContext(ShopCtx)

function loadBox(): CartItem[] {
	try {
		return (JSON.parse(localStorage.getItem('gls_box') || '[]') as CartItem[]).filter(isValidItem)
	} catch {
		return []
	}
}

function isCouponExpired(c: Pick<CouponValidation, 'expires_at'> | null): boolean {
	return Boolean(c?.expires_at && Date.now() > new Date(c.expires_at).getTime())
}

function loadCoupon(): CouponValidation | null {
	try {
		const raw = JSON.parse(localStorage.getItem('gls_coupon') || 'null')
		if (!raw || typeof raw.code !== 'string' || !raw.code) return null
		return isCouponExpired(raw) ? null : raw
	} catch {
		return null
	}
}

export function ShopProvider({ children }: { children: ReactNode }) {
	const [box, setBox] = useState<CartItem[]>(loadBox)
	const [toastMsg, setToastMsg] = useState('')
	const [toastShown, setToastShown] = useState(false)
	const toastTimer = useRef<number>()
	const [productId, setProductId] = useState<string | null>(null)
	const [comboOpen, setComboOpen] = useState(false)
	const [customModalOpen, setCustomModalOpen] = useState(false)
	const [checkout, setCheckout] = useState({ open: false, step: 0, nonce: 0 })
	const [priceSelectMode, setPriceSelectMode] = useState(false)
	const [priceSelectIds, setPriceSelectIds] = useState<string[]>([])
	const [priceRequest, setPriceRequest] = useState<{
		open: boolean
		mode: 'product' | 'cart' | 'selection'
		selection: Selection | null
		selectionItems: Selection[]
		nonce: number
	}>({
		open: false,
		mode: 'product',
		selection: null,
		selectionItems: [],
		nonce: 0,
	})
	const [termsOpen, setTermsOpen] = useState(false)
	const [drawerOpen, setDrawerOpen] = useState(false)
	const [coupon, setCoupon] = useState<CouponValidation | null>(loadCoupon)

	useEffect(() => {
		try {
			localStorage.setItem('gls_box', JSON.stringify(box))
		} catch {
			/* storage unavailable */
		}
	}, [box])

	useEffect(() => {
		if (!coupon) return
		if (isCouponExpired(coupon)) {
			setCoupon(null)
			return
		}
		try {
			localStorage.setItem('gls_coupon', JSON.stringify(coupon))
		} catch {
			/* storage unavailable */
		}
	}, [coupon])

	useEffect(() => {
		if (!coupon?.expires_at) return
		const ms = new Date(coupon.expires_at).getTime() - Date.now()
		if (ms <= 0) {
			setCoupon(null)
			return
		}
		// Auto-clear an active coupon at the exact expiration instant if a tab remains open overnight
		if (ms < 2147483647) {
			const t = window.setTimeout(() => setCoupon(null), ms + 250)
			return () => window.clearTimeout(t)
		}
	}, [coupon])

	useEffect(() => {
		if (coupon) return
		try {
			localStorage.removeItem('gls_coupon')
		} catch {
			/* storage unavailable */
		}
	}, [coupon])

	const applyCoupon = useCallback(
		async (code: string) => {
			const res = await validateSampleCoupon(code, box)
			setCoupon(res)
			return res
		},
		[box]
	)

	const removeCoupon = useCallback(() => setCoupon(null), [])

	const toast = useCallback((msg: string) => {
		setToastMsg(msg)
		setToastShown(true)
		clearTimeout(toastTimer.current)
		toastTimer.current = window.setTimeout(() => setToastShown(false), 4200)
	}, [])

	const addSel = useCallback((sel: Selection) => setBox((b) => mergeSel(b, sel)), [])

	const value = useMemo<Shop>(
		() => ({
			box,
			addSel,
			quickAdd: (pid) => {
				addSel(defaultSel(pid))
				setDrawerOpen(true)
			},
			updateAt: (idx, patch) => setBox((b) => updateItem(b, idx, patch)),
			drawerOpen,
			openDrawer: () => setDrawerOpen(true),
			closeDrawer: () => setDrawerOpen(false),
			addCombo: (item) => setBox((b) => [...b, item]),
			addCustom: (item) => {
				setBox((b) => [...b, item])
				setDrawerOpen(true)
			},
			removeAt: (idx) => setBox((b) => b.filter((_, k) => k !== idx)),
			clearBox: () => setBox([]),
			toast,
			toastMsg,
			toastShown,
			productId,
			openProduct: setProductId,
			closeProduct: () => setProductId(null),
			comboOpen,
			setComboOpen,
			customModalOpen,
			setCustomModalOpen,
			checkout,
			openCheckout: (step) => setCheckout((c) => ({ open: true, step, nonce: c.nonce + 1 })),
			closeCheckout: () => setCheckout((c) => ({ ...c, open: false })),
			priceSelectMode,
			setPriceSelectMode,
			priceSelectIds,
			togglePriceSelectId: (pid) =>
				setPriceSelectIds((prev) => (prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid])),
			clearPriceSelect: () => {
				setPriceSelectIds([])
				setPriceSelectMode(false)
			},
			priceRequest,
			openProductPriceRequest: (selection) =>
				setPriceRequest((r) => ({ open: true, mode: 'product', selection, selectionItems: [], nonce: r.nonce + 1 })),
			openCartPriceRequest: () =>
				setPriceRequest((r) => ({ open: true, mode: 'cart', selection: null, selectionItems: [], nonce: r.nonce + 1 })),
			openSelectionPriceRequest: () =>
				setPriceRequest((r) => ({
					open: true,
					mode: 'selection',
					selection: null,
					selectionItems: priceSelectIds.map((id) => defaultSel(id)),
					nonce: r.nonce + 1,
				})),
			closePriceRequest: () => setPriceRequest((r) => ({ ...r, open: false })),
			coupon,
			applyCoupon,
			removeCoupon,
			termsOpen,
			setTermsOpen,
		}),
		[box, addSel, drawerOpen, toast, toastMsg, toastShown, productId, comboOpen, customModalOpen, checkout, priceSelectMode, priceSelectIds, priceRequest, coupon, applyCoupon, removeCoupon, termsOpen]
	)
	return <ShopCtx.Provider value={value}>{children}</ShopCtx.Provider>
}

export function Toast() {
	const { toastMsg, toastShown } = useShop()
	return (
		<div className={`toast${toastShown ? ' show' : ''}`} role='status' aria-live='polite'>
			{toastMsg}
		</div>
	)
}
