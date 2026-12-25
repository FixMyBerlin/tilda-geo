local SET = require('topics.helper.sets')

-- `amenity` and `education` values that get the tag `formalEducation`
return SET.set({
  'childcare',
  'college',
  'kindergarten',
  'research_institute',
  'school',
  'university',
})

