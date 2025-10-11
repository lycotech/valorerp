/**
 * Edit Sales Invoice Page
 * Reuses the invoice form component in edit mode
 */

import InvoiceFormPage from '../../new/page';

export default function EditInvoicePage() {
  // The form component will detect edit mode from the URL
  return <InvoiceFormPage />;
}
