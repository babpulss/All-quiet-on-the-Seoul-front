// Original pixel-art candle badge. Render each of the platform icon sizes directly.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let destination = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
func draw(size: Int, scale: Int) throws {
    let pixels = size * scale
    let colorSpace = CGColorSpaceCreateDeviceRGB()
    let ctx = CGContext(data: nil, width: pixels, height: pixels, bitsPerComponent: 8, bytesPerRow: 0,
                      space: colorSpace, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    let unit = CGFloat(pixels) / 64
    ctx.scaleBy(x: unit, y: unit)
    func square(_ x: Int, _ y: Int, _ w: Int, _ h: Int, _ rgb: Int) {
        ctx.setFillColor(red: CGFloat(rgb>>16) / 255, green: CGFloat((rgb>>8)&255) / 255,
                         blue: CGFloat(rgb&255) / 255, alpha: 1)
        ctx.fill(CGRect(x: x, y: 64-y-h, width: w, height: h))
    }
    ctx.addPath(CGPath(roundedRect: CGRect(x: 4, y: 4, width: 56, height: 56),
                       cornerWidth: 12.5, cornerHeight: 12.5, transform: nil))
    ctx.clip()
    square(4,4,56,56,0x0e1b30)
    square(4,4,56,3,0x404d63)
    square(4,55,56,5,0x091324)
    for i in 0..<8 {
        let height = [8,13,6,10,10,6,15,9][i]
        let x = 5 + 7*i
        square(x,46-height,6,height,0x213953)
        square(x+1,48-height,2,2,0xf3a745)
        square(x+1,52-height,2,2,0x607591)
    }
    square(4,47,56,3,0x669d9e)
    square(4,50,56,2,0x324764)
    for (i, bounds) in [[32,34],[30,34],[28,33],[26,32],[25,36],[24,39],[23,40],[23,41],[24,41],[25,40],[27,38],[29,36]].enumerated() {
        square(bounds[0],11+i*2,bounds[1]-bounds[0],2,i<5 ? 0xf18432 : 0xffb540)
    }
    square(30,22,4,4,0xffda74)
    square(28,26,9,7,0xffe6a1)
    square(30,28,5,6,0xfff9cf)
    square(31,33,2,6,0x5f3429)
    square(18,37,28,4,0xf5efd5)
    for i in 0..<5 {
        let inset = i/2
        square(21+inset,41+i*3,22-inset*2,3,0xdfae6c)
        square(26+inset,41+i*3,14-inset*2,3,0xffdc8a)
    }
    let file = "icon_\(size)x\(size)" + (scale==2 ? "@2x" : "") + ".png"
    let url = destination.appendingPathComponent(file)
    let out = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(out, ctx.makeImage()!, nil)
    guard CGImageDestinationFinalize(out) else { throw CocoaError(.fileWriteUnknown) }
}
DispatchQueue.concurrentPerform(iterations: 10) { i in
    try! draw(size: [16,32,128,256,512][i/2], scale: 1+i%2)
}
