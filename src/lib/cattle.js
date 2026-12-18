export const STATUSES = ['milking', 'dry', 'pregnant', 'heifer', 'calf', 'sold', 'dead']
export const HEALTH_STATUSES = ['healthy', 'attention', 'critical', 'recovering']
export const healthTone = { healthy: 'green', attention: 'amber', critical: 'red', recovering: 'blue' }
export const statusTone = { milking: 'blue', dry: 'amber', pregnant: 'violet', heifer: 'green', calf: 'slate', sold: 'slate', dead: 'red' }
export const BREEDS = ['Holstein Friesian', 'Jersey', 'Gir', 'Sahiwal', 'Murrah Buffalo', 'HF cross', 'Jersey cross', 'Other']
export const photoPath = (farmId, cowId) => `${farmId}/${cowId}.jpg`
