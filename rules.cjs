function offers(items, now = Date.now()) {
  const games = new Map()
  for (const item of items) {
    const price = item.price?.totalPrice
    const active = item.promotions?.promotionalOffers?.some(group =>
      group.promotionalOffers?.some(p => Date.parse(p.startDate) <= now &&
        now < Date.parse(p.endDate) && p.discountSetting?.discountPercentage === 0))
    if (!active || item.offerType !== 'BASE_GAME' || price?.discountPrice !== 0 ||
        !(price.originalPrice > 0) || !item.title || !item.id) continue
    const slug = item.catalogNs?.mappings?.find(m => m.pageType === 'productHome')?.pageSlug ||
      item.productSlug?.replace(/\/home$/, '') || item.urlSlug
    if (/^[a-z0-9_-]+$/i.test(slug || '')) games.set(item.id, {
      title:item.title, url:'https://store.epicgames.com/en-US/p/'+slug, id:item.id
    })
  }
  return [...games.values()]
}
const normalize = s => s.replace(/[™®©]/g,'').replace(/\s+/g,' ').trim().toLowerCase()
function safeOrder(body,title) {
  const lines = body.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  const totals = lines.filter(x=>/^total\b/i.test(x))
  if (totals.length !== 1 || !lines.some(x=> normalize(x)===normalize(title))) return false
  let value = totals[0].replace(/^total\s*:?\s*/i,'') || lines[lines.indexOf(totals[0])+1] || ''
  return /^(?:free|(?:[A-Z]{3}|US|R)?\s*[$€£₽₺₸₹¥₴]?\s*0(?:[.,]00)?(?:\s*(?:[A-Z]{3}|[$€£₽₺₸₹¥₴]))?)$/.test(value.toLowerCase()==='free'?'free':value)
}
module.exports={offers,safeOrder}
