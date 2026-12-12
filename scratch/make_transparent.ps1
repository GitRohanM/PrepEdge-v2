$sourceCode = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Collections.Generic;

public class ImageProcessor {
    public static void MakeBackgroundTransparent(string inputPath, string outputPath) {
        using (Bitmap bmp = new Bitmap(inputPath)) {
            int w = bmp.Width;
            int h = bmp.Height;
            
            bool[,] visited = new bool[w, h];
            Queue<Point> queue = new Queue<Point>();
            
            // Add the 4 corners
            queue.Enqueue(new Point(0, 0));
            queue.Enqueue(new Point(w - 1, 0));
            queue.Enqueue(new Point(0, h - 1));
            queue.Enqueue(new Point(w - 1, h - 1));
            
            visited[0, 0] = true;
            visited[w - 1, 0] = true;
            visited[0, h - 1] = true;
            visited[w - 1, h - 1] = true;
            
            Color targetColor = bmp.GetPixel(0, 0);
            
            // Check if color is close to white background
            Func<Color, Color, bool> isSimilar = (c1, c2) => {
                return Math.Abs((int)c1.R - (int)c2.R) < 15 &&
                       Math.Abs((int)c1.G - (int)c2.G) < 15 &&
                       Math.Abs((int)c1.B - (int)c2.B) < 15;
            };
            
            while (queue.Count > 0) {
                Point p = queue.Dequeue();
                bmp.SetPixel(p.X, p.Y, Color.FromArgb(0, 0, 0, 0));
                
                int[] dx = { 0, 0, 1, -1 };
                int[] dy = { 1, -1, 0, 0 };
                
                for (int i = 0; i < 4; i++) {
                    int nx = p.X + dx[i];
                    int ny = p.Y + dy[i];
                    
                    if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                        if (!visited[nx, ny]) {
                            Color c = bmp.GetPixel(nx, ny);
                            if (isSimilar(c, targetColor)) {
                                visited[nx, ny] = true;
                                queue.Enqueue(new Point(nx, ny));
                            }
                        }
                    }
                }
            }
            
            bmp.Save(outputPath, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $sourceCode -ReferencedAssemblies "System.Drawing"
[ImageProcessor]::MakeBackgroundTransparent("D:\PrepEdge\public\logo-active.png", "D:\PrepEdge\public\logo-active-transparent.png")
