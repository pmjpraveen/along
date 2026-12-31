Pod::Spec.new do |s|
  s.name           = 'BillText'
  s.version        = '1.0.0'
  s.summary        = 'Text on a picture of a bill, with positions'
  s.license        = 'MIT'
  s.author         = 'along'
  s.homepage       = 'https://getalong.xyz'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,swift}"
end
