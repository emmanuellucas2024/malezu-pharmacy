import React, { useRef } from 'react';
import { Printer, X, Check, Building2 } from 'lucide-react';
import { Sale, PharmacySettings } from '../../types';
import { formatTZS, formatDateTime } from '../../utils/finance';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Sale | null;
  settings: PharmacySettings;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  sale,
  settings
}) => {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [printFormat, setPrintFormat] = React.useState<'thermal80' | 'thermal58' | 'a4'>('thermal80');

  if (!isOpen || !sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header Actions */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-sm">Receipt Preview — #{sale.receiptNumber}</h3>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={printFormat}
              onChange={e => setPrintFormat(e.target.value as any)}
              className="bg-slate-800 text-white text-xs px-2.5 py-1 rounded border border-slate-700 focus:outline-hidden"
            >
              <option value="thermal80">80mm Thermal</option>
              <option value="thermal58">58mm Thermal</option>
              <option value="a4">Standard A4</option>
            </select>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Area */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-100 flex justify-center">
          <div
            ref={receiptRef}
            id="printable-receipt"
            className={`bg-white p-6 shadow-sm border border-slate-200 text-slate-900 font-mono text-xs ${
              printFormat === 'thermal58'
                ? 'w-[280px]'
                : printFormat === 'thermal80'
                ? 'w-[360px]'
                : 'w-[440px]'
            }`}
          >
            {/* Header */}
            <div className="text-center pb-3 border-b border-dashed border-slate-300">
              <div className="font-bold text-sm uppercase tracking-tight text-slate-900">
                {settings.name || 'MALEZU NKWAVI PHARMACY'}
              </div>
              <div className="text-2xs text-slate-600 mt-0.5">
                {settings.address || 'Malezu Nkwavi Plaza, Main Road'}
              </div>
              <div className="text-2xs text-slate-600">
                {settings.location || 'Dar es Salaam, Tanzania'}
              </div>
              <div className="text-2xs text-slate-600">
                Tel: {settings.phone || '+255 700 000 000'}
              </div>
              {settings.tinNumber && (
                <div className="text-2xs text-slate-500 mt-1">
                  TIN: {settings.tinNumber} | Lic: {settings.licenseNumber}
                </div>
              )}
            </div>

            {/* Receipt Meta */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-2xs">
              <div className="flex justify-between">
                <span>Receipt #:</span>
                <span className="font-bold">{sale.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Date & Time:</span>
                <span>{formatDateTime(sale.timestamp)}</span>
              </div>
              <div className="flex justify-between">
                <span>Cashier:</span>
                <span>{sale.cashierName}</span>
              </div>
              {sale.customerName && (
                <div className="flex justify-between">
                  <span>Customer:</span>
                  <span className="font-semibold">{sale.customerName}</span>
                </div>
              )}
            </div>

            {/* Items Table */}
            <div className="py-3 border-b border-dashed border-slate-300">
              <div className="grid grid-cols-12 font-bold text-2xs text-slate-700 pb-1 border-b border-slate-200">
                <span className="col-span-6">Item</span>
                <span className="col-span-2 text-center">Qty</span>
                <span className="col-span-2 text-right">Price</span>
                <span className="col-span-2 text-right">Total</span>
              </div>

              <div className="divide-y divide-slate-100 py-1">
                {sale.items.map((it, idx) => (
                  <div key={idx} className="py-1.5 text-2xs">
                    <div className="font-semibold text-slate-900">{it.medicineName}</div>
                    <div className="text-3xs text-slate-500">
                      B#{it.batchNumber} &bull; Exp: {it.expiryDate}
                    </div>
                    <div className="grid grid-cols-12 text-slate-600 pt-0.5">
                      <span className="col-span-6"></span>
                      <span className="col-span-2 text-center">{it.quantity}</span>
                      <span className="col-span-2 text-right">{formatTZS(it.unitPrice, false)}</span>
                      <span className="col-span-2 text-right font-semibold text-slate-900">
                        {formatTZS(it.total, false)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Totals */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-2xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span>{formatTZS(sale.subtotal)}</span>
              </div>
              {sale.totalDiscount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount:</span>
                  <span>-{formatTZS(sale.totalDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>TOTAL AMOUNT:</span>
                <span>{formatTZS(sale.totalAmount)}</span>
              </div>

              <div className="flex justify-between pt-1">
                <span>Payment Method:</span>
                <span className="font-semibold capitalize">
                  {sale.paymentMethod === 'mobile_money'
                    ? `${sale.mobileProvider || 'Mobile Money'} (${sale.mobileReference || 'Paid'})`
                    : sale.paymentMethod}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Amount Paid:</span>
                <span>{formatTZS(sale.amountPaid)}</span>
              </div>
              {!sale.isCreditSale && (
                <div className="flex justify-between">
                  <span>Change Given:</span>
                  <span className="font-bold">{formatTZS(sale.changeGiven)}</span>
                </div>
              )}
              {sale.isCreditSale && (
                <div className="flex justify-between text-rose-600 font-bold">
                  <span>Credit Balance Recorded:</span>
                  <span>{formatTZS(Math.max(0, sale.totalAmount - sale.amountPaid))}</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 text-center text-3xs text-slate-500 space-y-1">
              <div className="font-semibold text-slate-700">
                {settings.receiptFooter || 'Thank you for choosing Malezu Nkwavi Pharmacy.'}
              </div>
              <div>Keep this receipt for valid return verification.</div>
              <div className="text-4xs text-slate-400 pt-1">
                Powered by Malezu Nkwavi Pharmacy POS
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-white border-t border-slate-200 flex justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition"
          >
            <Printer className="w-4 h-4" />
            Print Receipt Now
          </button>
        </div>
      </div>
    </div>
  );
};
