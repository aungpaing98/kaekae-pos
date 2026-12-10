import { amount, api, dateTime, esc, money, saveFile, showMessage } from './common.js';
import { receiptPdf } from './receipt-pdf.js';

const $ = (selector) => document.querySelector(selector);
const params = new URLSearchParams(location.search);

async function render() {
  const [{ shop }, sale] = await Promise.all([api('/api/config'), api(`/api/sales/${Number(params.get('id'))}`)]);

  $('#shop-name').textContent = shop.name;
  $('#shop-tagline').textContent = shop.tagline;
  $('#shop-address').textContent = shop.address;
  $('#shop-phones').textContent = shop.phones.join(', ');
  $('#shop-footer').textContent = shop.footer;

  $('#receipt-no').textContent = sale.receipt_no;
  $('#receipt-date').textContent = dateTime(sale.created_at);
  $('#cashier').textContent = sale.cashier_name ?? '';
  $('#cashier-row').hidden = !sale.cashier_name; // sales made before logins existed
  $('#items').innerHTML = sale.items
    .map(
      (item) => `
      <tr>
        <td>${esc(item.name)}<div class="r-price">@ ${amount(item.unit_price)}</div></td>
        <td class="num">${item.qty}</td>
        <td class="num">${amount(item.line_total)}</td>
      </tr>`,
    )
    .join('');
  $('#total').textContent = money(sale.total);
  $('#customer').textContent = sale.customer_name ?? '';
  $('#customer-row').hidden = !sale.customer_name;
  // Paid / balance lines only when something is still owed, so a normal receipt stays short.
  $('#credit-rows').hidden = sale.credit <= 0 || Boolean(sale.voided_at);
  $('#paid').textContent = money(sale.paid);
  $('#credit').textContent = money(sale.credit);
  $('#void-stamp').hidden = !sale.voided_at;
  $('#receipt').hidden = false;
  document.title = `Receipt ${sale.receipt_no}`;
  $('#share').addEventListener('click', () => share(sale.receipt_no).catch((err) => showMessage($('#message'), err.message)));
  $('#share').disabled = false;

  if (params.get('print') === '1') {
    // Drop the flag so refreshing the page does not print a second copy.
    params.delete('print');
    history.replaceState(null, '', `?${params}`);
    await document.fonts.ready;
    print();
  }
}

// Opens the device's share menu (Viber, WeChat, Messenger...) with the receipt as a PDF.
// Browsers that cannot share files get the PDF as a download instead.
async function share(receiptNo) {
  showMessage($('#message'), '');
  showMessage($('#notice'), '');
  const file = new File([receiptPdf($('#receipt'))], `kaekae_receipt_${receiptNo}.pdf`, { type: 'application/pdf' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return; // closed the menu without choosing an app
    }
  }
  saveFile(file, file.name);
  showMessage($('#notice'), `This browser cannot open a share menu, so ${file.name} was downloaded. Attach it in Viber, WeChat or Messenger.`);
}

$('#print').addEventListener('click', () => print());
render().catch((err) => showMessage($('#message'), err.message));
