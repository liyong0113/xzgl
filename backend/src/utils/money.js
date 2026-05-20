function toMoney(value) {
  const num = Number(value || 0);
  return Number(num.toFixed(2));
}

function calculateSalary(body = {}, items = []) {
  const incomeItems = items
    .filter((item) => item.item_type === 'income')
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const deductionItems = items
    .filter((item) => item.item_type === 'deduction')
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const gross = Number(body.base_salary || 0)
    + Number(body.service_commission || 0)
    + Number(body.reward_amount || 0)
    + incomeItems;

  const net = gross
    - Number(body.deduction_amount || 0)
    - Number(body.social_security_amount || 0)
    - Number(body.other_deduction_amount || 0)
    - deductionItems;

  return {
    gross_amount: toMoney(gross),
    net_amount: toMoney(net)
  };
}

module.exports = { calculateSalary, toMoney };
