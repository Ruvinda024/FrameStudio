import {
  generateInvoicePdfBuffer,
  getInvoiceDetails,
  listUserInvoices,
} from '../services/invoice.service.js';

export async function fetchMyInvoices(req, res, next) {
  try {
    const invoices = await listUserInvoices(req.user.id);
    res.json({ success: true, data: invoices });
  } catch (error) {
    next(error);
  }
}

export async function fetchInvoiceDetail(req, res, next) {
  try {
    const invoice = await getInvoiceDetails(req.params.invoiceNumber, req.user);
    res.json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
}

export async function downloadInvoicePdf(req, res, next) {
  try {
    const buffer = await generateInvoicePdfBuffer(req.params.invoiceNumber, req.user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="FrameStudio-${req.params.invoiceNumber}.pdf"`
    );
    res.send(buffer);
  } catch (error) {
    next(error);
  }
}
