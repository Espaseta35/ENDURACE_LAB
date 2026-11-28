// Voz neuronal/premium de macOS a archivo, eligiendo la voz por identificador exacto.
// Uso: tts <identificador_voz> <velocidad 0-1 (0.5 normal)> <salida.caf> <texto>
import AVFoundation

let a = CommandLine.arguments
guard a.count >= 5, let voz = AVSpeechSynthesisVoice(identifier: a[1]) else {
  FileHandle.standardError.write("Voz no encontrada: \(CommandLine.arguments.dropFirst().first ?? "")\n".data(using: .utf8)!); exit(1)
}
let u = AVSpeechUtterance(string: a[4...].joined(separator: " "))
u.voice = voz
u.rate = Float(a[2]) ?? 0.5
let out = URL(fileURLWithPath: a[3])
try? FileManager.default.removeItem(at: out)

let synth = AVSpeechSynthesizer()
var file: AVAudioFile?
var done = false
synth.write(u) { buf in
  guard let pcm = buf as? AVAudioPCMBuffer else { return }
  if pcm.frameLength == 0 { done = true; return }
  if file == nil { file = try? AVAudioFile(forWriting: out, settings: pcm.format.settings, commonFormat: pcm.format.commonFormat, interleaved: pcm.format.isInterleaved) }
  try? file?.write(from: pcm)
}
while !done { RunLoop.current.run(until: Date().addingTimeInterval(0.05)) }
file = nil
print("OK")
