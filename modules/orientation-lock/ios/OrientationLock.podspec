Pod::Spec.new do |s|
  s.name           = 'OrientationLock'
  s.version        = '1.0.0'
  s.summary        = 'Keeps the board from turning with the device on iOS 26 and later'
  s.description    = s.summary
  s.license        = 'MIT'
  s.author         = 'Cribbage Board'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
