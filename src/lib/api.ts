/* fg-api calls. Sample orders are priced and saved by the server; they show up in the
   GLS admin panel under Nutrition > Sample Booking once paid. */
import type { CartItem } from './helpers'
import { withVisitorTracking } from '../crm/fg-crm-tracking'

const isLocal =
	['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(location.hostname) ||
	location.hostname.startsWith('192.168.') ||
	location.hostname.startsWith('10.') ||
	location.hostname.startsWith('172.') ||
	location.hostname.endsWith('.local')

export const API_BASE = (
	import.meta.env.VITE_API_BASE_URL || (isLocal ? `http://${location.hostname}:8080` : 'https://api.fggroup.in')
).replace(/\/+$/, '')
const PUBLIC = `${API_BASE}/public/v1`

/* Source tag, so contact inquiries are routed to the GLS team (fg-api contact-us.js). */
export const SOURCE = 'gomzilifesciences.in/nutrition/sample-booking'

async function post<T = any>(path: string, body: unknown): Promise<T> {
	let res: Response
	try {
		res = await fetch(PUBLIC + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
	} catch {
		throw new Error('We couldn’t reach the server. Check your connection and try again.')
	}
	const json = await res.json().catch(() => ({}))
	if (!res.ok) throw new Error(json?.message || 'Something went wrong. Please try again.')
	return json?.data as T
}

/* OTP is sent to the customer's email via Resend API (Gomzi Lifesciences).
   In development the API also returns the code for convenience. */
export const sendOtp = (mobile: string, email: string) => {
	const cleanEmail = email.trim()
	if (!cleanEmail) return Promise.reject(new Error('Email is required to send OTP.'))
	return post<{ verification_id: string; otp?: string; channel?: string }>('/inquiry-otp/send', {
		mobile,
		country_code: '+91',
		email: cleanEmail,
		channel: 'email',
		purpose: 'gls-sample-booking',
	})
}
export const verifyOtp = (verification_id: string, otp: string) => post('/inquiry-otp/verify', { verification_id, otp })

export interface CouponValidation {
	code: string
	title: string
	description?: string
	free_order?: boolean
	expires_at?: string | null
	subtotal?: number
	base_shipping?: number
	shipping?: number
	discount?: number
	amount?: number
}

export interface Customer { name: string; company: string; mobile: string; email: string; addr1: string; addr2: string; city: string; pin: string; state: string; gst: string; terms: boolean }
export interface CreatedOrder {
	booking_id: string
	order_id: string
	amount: number
	subtotal: number
	shipping: number
	discount?: number
	coupon_code?: string | null
	free_order?: boolean
	confirmed?: ConfirmedOrder
	razorpay?: { key: string; order_id: string; amount: number; currency: string }
}
export interface ConfirmedOrder {
	order_id: string
	amount: number
	subtotal?: number
	shipping?: number
	discount?: number
	coupon_code?: string
	payment_method?: string
	paid_at: string
	customer_name: string
	email: string
	invoice_number?: string
	/** Signed token for the customer's own invoice PDF */
	invoice_token?: string
}

/* Invoice PDF link; the server sends it as a download */
export const invoiceUrl = (token: string) => `${PUBLIC}/gls-sample-booking/invoice?token=${encodeURIComponent(token)}`
export const invoiceUrlByOrderId = (orderId: string) => `${PUBLIC}/gls-sample-booking/invoice?order_id=${encodeURIComponent(orderId)}`

export interface InvoiceInfo {
	order_id: string
	invoice_number?: string
	customer_name: string
	amount: number
	booking_date?: string
	download_url?: string
}

export async function lookupInvoice(orderIdOrMobile: string): Promise<InvoiceInfo> {
	const q = orderIdOrMobile.trim()
	const digits = q.replace(/\D/g, '')
	const isMobile = !/[a-zA-Z]/.test(q) && (digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))
	const param = isMobile ? 'mobile' : 'order_id'
	const val = isMobile && digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : (isMobile ? digits : q)

	const res = await fetch(`${PUBLIC}/gls-sample-booking/invoice?${param}=${encodeURIComponent(val)}&info=true`, {
		headers: { Accept: 'application/json' },
	})
	const json = await res.json().catch(() => ({}))
	if (!res.ok) throw new Error(json?.message || 'Invoice not found. Please check your Order ID.')
	return json?.data
}

const toPayloadItem = (i: CartItem) => {
	if (i.kind === 'combo') {
		return { kind: 'combo', parts: i.parts.map(({ pid, flavour, variant, extra }) => ({ pid, flavour, variant, extra })) }
	}
	if (i.kind === 'custom') {
		return {
			kind: 'custom',
			name: i.name,
			category: i.category,
			custom_category: i.customCategory,
			flavour: i.flavour,
			pack: i.pack,
			notes: i.notes,
			attachment: i.attachment,
			attachments: i.attachments,
			ingredients_attachment: i.ingredientsAttachment,
			ingredients_attachments: i.ingredientsAttachments,
			qty: i.qty,
		}
	}
	return { kind: 'single', pid: i.pid, flavour: i.flavour, variant: i.variant, qty: i.qty }
}

export async function uploadCustomAttachment(file: Blob | File, filename = 'sample-custom.jpg'): Promise<string> {
	const fd = new FormData()
	fd.append('files', file, filename)
	let res: Response
	try {
		res = await fetch(`${PUBLIC}/file-upload`, { method: 'POST', body: fd })
	} catch {
		throw new Error('Failed to upload image. Please check your internet connection.')
	}
	const json = await res.json().catch(() => ({}))
	if (!res.ok) throw new Error(json?.message || 'File upload failed')
	const fileLocations = json?.data?.fileLocations
	if (fileLocations && fileLocations.length > 0) return fileLocations[0]
	const fileURLs = json?.data?.fileURLs
	if (fileURLs && fileURLs.length > 0) return fileURLs[0]
	return ''
}

export const validateSampleCoupon = (code: string, box: CartItem[] = []) =>
	post<CouponValidation>('/gls-sample-booking/validate-coupon', {
		code: code.trim(),
		items: box.map(toPayloadItem),
	})

export const createSampleOrder = (verification_id: string, c: Customer, box: CartItem[], method: string, couponCode?: string) =>
	post<CreatedOrder>('/gls-sample-booking/create-order', {
		verification_id,
		customer: { name: c.name, company: c.company, mobile: c.mobile, email: c.email, gstin: c.gst },
		address: { address_line_1: c.addr1, address_line_2: c.addr2, city: c.city, state: c.state, pin_code: c.pin },
		items: box.map(toPayloadItem),
		payment_method: method,
		...(couponCode?.trim() ? { coupon_code: couponCode.trim() } : {}),
	})

export const verifySamplePayment = (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
	post<ConfirmedOrder>('/gls-sample-booking/verify-payment', r)

/* Price requests and R&D consultations are contact inquiries, not sample orders: they show up in the
   GLS admin panel under Nutrition > Contact Inquiry, told apart by their subject. */
export type InquiryKind = 'pricing' | 'consult'
export const INQUIRY_SUBJECTS: Record<InquiryKind, string> = { pricing: 'Price your own formula', consult: 'Book an R&D consultation' }

/* withVisitorTracking adds the visitor id (when the visitor agreed), so the inquiry joins their CRM lead. */
export const submitInquiry = async (kind: InquiryKind, d: { name: string; email: string; mobile: string; message: string; details: Record<string, unknown> }) =>
	post('/contact-inquiry', await withVisitorTracking({ ...d, subject: INQUIRY_SUBJECTS[kind], source: `${SOURCE}#${kind}` }))

export interface PriceRequestResponse {
	request_id: string
	request_type: 'product' | 'cart'
	email?: string
	listed_total: number
	negotiated_price: number | null
	createdAt: string
}

export async function submitSamplePriceRequest(d: {
	request_type: 'product' | 'cart'
	customer: { name: string; mobile: string; email: string }
	negotiated_price?: number | null
	description: string
	items: CartItem[]
	item_negotiated_prices?: Array<number | null>
	item_sizes?: Array<string | null>
}): Promise<PriceRequestResponse> {
	const tracked = await withVisitorTracking({
		name: d.customer.name,
		email: d.customer.email,
		mobile: d.customer.mobile,
		message: d.description,
	})
	const visitor_id = typeof (tracked as any)?.details?.visitor_id === 'string' ? (tracked as any).details.visitor_id : undefined
	return post<PriceRequestResponse>('/gls-sample-booking/price-request', {
		request_type: d.request_type,
		customer: d.customer,
		negotiated_price: d.negotiated_price ?? null,
		description: d.description,
		items: d.items.map((item, idx) => ({
			...toPayloadItem(item),
			negotiated_price: d.item_negotiated_prices?.[idx] ?? null,
			requested_size: d.item_sizes?.[idx] || null,
		})),
		visitor_id,
	})
}

let rzpScript: Promise<void> | null = null
export function loadRazorpay() {
	if (window.Razorpay) return Promise.resolve()
	return (rzpScript ||= new Promise<void>((resolve, reject) => {
		const s = document.createElement('script')
		s.src = 'https://checkout.razorpay.com/v1/checkout.js'
		s.onload = () => resolve()
		s.onerror = () => {
			rzpScript = null
			reject(new Error('Couldn’t load the payment window. Check your connection and try again.'))
		}
		document.body.appendChild(s)
	}))
}

export interface FeedbackProduct {
	_id: string
	product_name: string
	product_code?: string
	flavour?: string
	variant?: string
	pack?: string
	quantity?: number
	price?: number
	bundle?: string
	bundle_price?: number
	rating?: number
	remarks?: string
}

export interface SampleBookingFeedbackData {
	_id: string
	customer_name?: string
	company_name?: string
	email?: string
	mobile?: string
	order_id?: string
	invoice_number?: string
	amount?: number
	booking_date?: string
	createdAt?: string
	sample_status?: string
	courier_name?: string
	awb?: string
	tracking_id?: string
	tracking_link?: string
	note?: string
	products: FeedbackProduct[]
}

export async function getSampleBookingForFeedback(id: string): Promise<SampleBookingFeedbackData> {
	const res = await fetch(`${PUBLIC}/gls-sample-booking/feedback?id=${encodeURIComponent(id)}`, {
		headers: { Accept: 'application/json' },
	})
	const json = await res.json().catch(() => ({}))
	if (!res.ok) throw new Error(json?.message || 'Could not load sample order details.')
	const list = Array.isArray(json?.data) ? json.data : json?.data ? [json.data] : []
	if (!list.length) throw new Error('Sample order not found.')
	return list[0]
}

export async function submitSampleBookingFeedback(payload: {
	id: string
	products: Array<{ _id: string; product_name: string; rating: number; remarks: string }>
}): Promise<SampleBookingFeedbackData> {
	const res = await fetch(`${PUBLIC}/gls-sample-booking/feedback`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload),
	})
	const json = await res.json().catch(() => ({}))
	if (!res.ok) throw new Error(json?.message || 'Could not submit feedback. Please try again.')
	return json?.data
}
