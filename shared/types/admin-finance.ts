/**
 * Admin finance report — mirrors zenko-api's model/finance_report.go.
 * Amounts are whole rupiah; timestamps Unix seconds; daily dates are WIB
 * calendar days (YYYY-MM-DD). Every figure is computed by the server from
 * orders, the sale ledger, payouts and bimbel invoices — the page only
 * formats them.
 */

export interface FinanceMarketplace {
  orders: number
  items: number
  buyers: number
  gross: number
  serviceFees: number
  uniqueCodes: number
  collected: number
  sellerShare: number
  platformShare: number
  unsettledShareItems: number
}

export interface FinanceSummary {
  range: { from: number, to: number }
  marketplace: FinanceMarketplace
  bimbel: { invoices: number, amount: number }
  payouts: {
    transferredCount: number
    transferredAmount: number
    pendingCount: number
    pendingAmount: number
  }
  liabilities: { held: number, available: number }
  revenue: number
  daily: { date: string, orders: number, gross: number, bimbelAmount: number }[]
}

export interface FinancePackageRow {
  slug: string
  title: string
  category: string
  productType: string
  sellerName: string
  sold: number
  gross: number
  sellerShare: number
  platformShare: number
  lastPaidAt: number
}

export interface FinanceBuyerRow {
  invoice: string
  paidAt: number
  buyerName: string
  buyerEmail: string
  price: number
  sellerShare: number
  paymentChannel: string
}

export interface FinanceSellerRow {
  accountId: string
  name: string
  email: string
  salesInRange: number
  earnedInRange: number
  held: number
  available: number
  pendingPayout: number
  paidOut: number
}

export interface FinanceBimbelRow {
  invoice: string
  bimbelId: string
  bimbelName: string
  kind: string
  months: number
  seatQuota: number
  amount: number
  paidAt: number
}

/** WIB calendar dates, both inclusive — what the API's ?from=&to= expect. */
export interface FinanceRangeQuery {
  from: string
  to: string
}
