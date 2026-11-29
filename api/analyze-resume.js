export default function handler(req, res) {
  // Set CORS headers for cross-origin requests
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' })
  }

  const { text } = req.body || {}

  if (!text || typeof text !== 'string' || text.trim().length < 50) {
    return res.status(400).json({
      error: 'Please provide at least 50 characters of resume text to analyze.'
    })
  }

  const raw = text.toLowerCase()

  // 1. Section Detection (40 points max)
  const sections = {
    contact: raw.includes('email') || raw.includes('phone') || raw.includes('@') || raw.includes('linkedin'),
    education: raw.includes('education') || raw.includes('university') || raw.includes('bachelor') || raw.includes('degree') || raw.includes('college'),
    experience: raw.includes('experience') || raw.includes('intern') || raw.includes('project') || raw.includes('work history'),
    skills: raw.includes('skill') || raw.includes('technologies') || raw.includes('tools') || raw.includes('competencies')
  }

  let sectionScore = 0
  if (sections.contact) sectionScore += 10
  if (sections.education) sectionScore += 10
  if (sections.experience) sectionScore += 10
  if (sections.skills) sectionScore += 10

  // 2. Technical Keyword Detection (30 points max)
  const techKeywords = [
    'javascript', 'python', 'react', 'node', 'sql', 'git', 'docker', 'aws',
    'typescript', 'html', 'css', 'api', 'mongodb', 'postgresql', 'c++', 'java'
  ]
  const matchedTech = techKeywords.filter((k) => raw.includes(k))
  const techScore = Math.min(30, matchedTech.length * 3)

  // 3. Action Verbs Detection (15 points max)
  const actionVerbs = [
    'developed', 'built', 'led', 'managed', 'created', 'designed',
    'implemented', 'improved', 'optimized', 'engineered', 'launched'
  ]
  const matchedVerbs = actionVerbs.filter((v) => raw.includes(v))
  const verbScore = Math.min(15, matchedVerbs.length * 3)

  // 4. Quantifiable Metrics Detection (15 points max)
  const hasNumbers = /\d+%|\$\d+|\d+\+?\s*(users|clients|projects|increase|growth)/i.test(text)
  const metricScore = hasNumbers ? 15 : 5

  const totalScore = Math.min(100, sectionScore + techScore + verbScore + metricScore)

  // Strengths
  const strengths = []
  if (sections.education) strengths.push('Identified comprehensive educational qualifications.')
  if (matchedTech.length >= 4) strengths.push(`Found ${matchedTech.length} top industry technical keywords.`)
  if (matchedVerbs.length >= 3) strengths.push('Good usage of proactive action verbs across experiences.')
  if (hasNumbers) strengths.push('Contains quantifiable achievements and numerical impact.')

  // Suggestions
  const suggestions = []
  if (!sections.experience) suggestions.push('Add a formal Experience or Projects section.')
  if (!hasNumbers) suggestions.push('Incorporate quantifiable metrics (e.g. "reduced latency by 30%").')
  if (matchedTech.length < 4) suggestions.push('Include more modern cloud and framework technologies.')

  return res.status(200).json({
    score: totalScore,
    sections,
    matchedKeywords: matchedTech,
    matchedVerbs,
    strengths: strengths.length ? strengths : ['Basic resume structure present.'],
    suggestions: suggestions.length ? suggestions : ['Keep your resume updated with recent milestones!']
  })
}
