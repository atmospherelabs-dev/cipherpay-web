interface SaleState {
  status: string;
  receivedZatoshis: number;
}

/** An open sale that can still show a code is put in front of the customer. Any other is only looked at by staff. */
export const facesCustomer = (sale: SaleState) => sale.status === 'pending' || sale.status === 'underpaid';

/** Money arrived too late or not in full. Closing the sale loses that notice, so only staff may do it. */
export const needsSettling = (sale: SaleState) => sale.status === 'expired' && sale.receivedZatoshis > 0;
