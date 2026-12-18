// Days of feed left, from the last 7 days of use. null when there is no recent use to judge by.
export function daysLeft(item, usageRows, today) {
  const t0 = new Date(today + 'T00:00:00')
  t0.setDate(t0.getDate() - 6)
  const from = t0.toLocaleDateString('en-CA')
  const used = usageRows
    .filter((u) => u.item_id === item.id && u.used_on >= from && u.used_on <= today)
    .reduce((s, u) => s + Number(u.qty), 0)
  const perDay = used / 7
  if (perDay <= 0) return null
  return Math.floor(Number(item.stock_qty) / perDay)
}
