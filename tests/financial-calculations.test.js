const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const match = appSource.match(/function calculateProjectFinancials\(project=\{\}\)\{[\s\S]*?\n\}/);
assert.ok(match, 'calculateProjectFinancials must remain defined in app.js');
const calculateProjectFinancials = vm.runInNewContext(`(${match[0]})`);

test('calculates invoice, outstanding, and profit with VAT excluded from profit', () => {
  const result = calculateProjectFinancials({
    revenue: 55000,
    companyPercent: 15,
    addVat: true,
    cost: 15000,
    paidAmount: 15000
  });

  assert.equal(result.companyFee, 8250);
  assert.equal(result.vat, 8855);
  assert.equal(result.totalInvoice, 72105);
  assert.equal(result.outstanding, 57105);
  assert.equal(result.netProfit, 48250);
});

test('does not add VAT when VAT is disabled', () => {
  const result = calculateProjectFinancials({
    revenue: 10000,
    companyPercent: 10,
    addVat: false,
    cost: 4000,
    paidAmount: 5000
  });

  assert.equal(result.totalInvoice, 11000);
  assert.equal(result.outstanding, 6000);
  assert.equal(result.netProfit, 7000);
});

test('flags loss projects without treating VAT as profit', () => {
  const result = calculateProjectFinancials({
    revenue: 20000,
    companyPercent: 15,
    addVat: true,
    cost: 25000,
    paidAmount: 0
  });

  assert.equal(result.netProfit, -2000);
  assert.equal(result.isLoss, true);
  assert.equal(result.vat, 3220);
});
