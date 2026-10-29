Pod::Spec.new do |s|
  s.name = 'PostRouletteRenderer'
  s.version = '1.0.0'
  s.summary = 'Local MP4 encoder for Post Roulette'
  s.description = 'Encodes rendered Post Roulette frames as a silent H.264 MP4.'
  s.author = 'Halli Castleberry'
  s.homepage = 'https://post-roulette-halli.halliboo-castleberry.chatgpt.site'
  s.license = { :type => 'Proprietary' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation', 'CoreVideo', 'UIKit'
  s.source_files = '**/*.{h,m,mm,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
