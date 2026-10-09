Pod::Spec.new do |s|
  s.name = 'FitAIMediaPreparation'
  s.version = '1.0.0'
  s.summary = 'Native Peefit media preparation'
  s.description = 'Compresses oversized post videos without trimming.'
  s.license = { :type => 'MIT' }
  s.author = 'Peefit'
  s.homepage = 'https://github.com/PreciousNwakama/fitai-mobile'
  s.platforms = { :ios => '16.0' }
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation'
  s.source_files = '**/*.{h,m,mm,swift}'
  s.swift_version = '5.9'
end
