import type { User } from './user'

/** Mirrors zenko-api model/admin_insights.go. */

export interface AdminAuditEvent {
  id: string
  actorId: string
  actorEmail: string
  actorName: string
  method: string
  /** Pola route, mis. /admin/products/:id/decision. */
  route: string
  /** Label tindakan dalam Bahasa Indonesia; route mentah bila belum berlabel. */
  action: string
  target: string
  params: Record<string, string>
  detail: Record<string, string | number | boolean>
  status: number
  createdAt: number
}

export interface AdminAuditAction {
  route: string
  method: string
  action: string
}

export type AdminOrderStatus = 'pending' | 'verifying' | 'paid' | 'expired'

export interface AdminOrderRow {
  invoice: string
  status: AdminOrderStatus
  accountId: string
  buyerName: string
  buyerEmail: string
  items: string
  amount: number
  paymentChannel: string
  createdAt: number
  paidAt?: number
}

export interface AdminOrderShare {
  productId: string
  productTitle: string
  recipientId: string
  recipientName: string
  amount: number
  sharePercent: number
  availableAt: number
}

export interface AdminOrderDetail {
  order: {
    invoice: string
    date: number
    paidAt: number | null
    method: string | null
    reference: string | null
    expiresAt: number | null
    status: AdminOrderStatus
    items: { slug: string, title: string, category: string, priceOriginal: number, price: number }[]
    serviceFee: number
    uniqueCode: number
    paymentChannel: string
  }
  accountId: string
  buyerName: string
  buyerEmail: string
  amount: number
  attributionSource: string
  attributionMedium: string
  attributionCampaign: string
  shares: AdminOrderShare[]
}

export interface AdminStudentAttempt {
  id: string
  packageSlug: string
  packageTitle: string
  number: number
  score: number
  maxScore: number
  passed?: boolean
  finishedAt: number
  durationSeconds?: number
}

export interface AdminStudentOwned {
  slug: string
  title: string
  category: string
  invoice: string
  paidAt: number
  price: number
}

export interface AdminReviewRow {
  id: string
  productId: string
  productSlug: string
  productTitle: string
  accountId: string
  authorName: string
  authorEmail: string
  rating: number
  tags: string[]
  reviewText: string
  isAnonymous: boolean
  tutorReplyText?: string
  isPublished: boolean
  createdAt: number
}

export interface AdminStudentDetail {
  user: User
  orders: AdminOrderRow[]
  owned: AdminStudentOwned[]
  attempts: AdminStudentAttempt[]
  reviews: AdminReviewRow[]
}

export interface AdminTryoutSection {
  title: string
  attempts: number
  averageCorrectPercent: number
  passRate?: number
}

export interface AdminTryoutQuestion {
  questionId: string
  sectionTitle: string
  number: number
  text: string
  seen: number
  correct: number
  unanswered: number
  wrongRate: number
}

export interface AdminTryoutStats {
  slug: string
  attempts: number
  participants: number
  firstAttempts: number
  averagePercent: number
  bestPercent: number
  passRate?: number
  averageDurationSeconds: number
  sittingsStarted: number
  sittingsSubmitted: number
  sections: AdminTryoutSection[]
  hardestQuestions: AdminTryoutQuestion[]
}
