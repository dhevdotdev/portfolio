package views

import "strings"

/*
 * The face the name is set in when there is room: five dots wide and seven tall, drawn two
 * dots to a text row with half blocks. A terminal cell is about twice as tall as it is wide,
 * so the dots come out square. Every letter is the same width, as in the page's monospace.
 *
 * It holds the letters the name uses. A name with any other letter is set as plain text.
 */
var nameFace = map[rune][faceRows]string{
	'D': {"####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."},
	'S': {".####", "#....", "#....", ".###.", "....#", "....#", "####."},
	'a': {".....", ".....", ".###.", "....#", ".####", "#...#", ".####"},
	'b': {"#....", "#....", "#.##.", "##..#", "#...#", "#...#", "####."},
	'e': {".....", ".....", ".###.", "#...#", "#####", "#....", ".###."},
	'h': {"#....", "#....", "#.##.", "##..#", "#...#", "#...#", "#...#"},
	'i': {"..#..", ".....", ".##..", "..#..", "..#..", "..#..", ".###."},
	'r': {".....", ".....", "#.##.", "##..#", "#....", "#....", "#...."},
	's': {".....", ".....", ".####", "#....", ".###.", "....#", "####."},
	'v': {".....", ".....", "#...#", "#...#", "#...#", ".#.#.", "..#.."},
}

const (
	faceRows = 7
	faceCols = 5
	// faceLines is how many text rows one line of the name takes: seven dots, two to a row.
	faceLines = (faceRows + 1) / 2
	// faceStep is a letter and the gap after it.
	faceStep = faceCols + 1
)

// inFace reports whether every letter of text has a drawing.
func inFace(text string) bool {
	for _, r := range text {
		if _, ok := nameFace[r]; !ok {
			return false
		}
	}
	return true
}

// faceWidth is how many columns text takes when set in the face.
func faceWidth(text string) int {
	return max(0, len([]rune(text))*faceStep-1)
}

// setInFace draws text as faceLines rows of half blocks.
func setInFace(text string) []string {
	rows := make([]strings.Builder, faceLines)
	for i, r := range []rune(text) {
		glyph := nameFace[r]
		for row := range rows {
			if i > 0 {
				rows[row].WriteByte(' ')
			}
			top := glyph[row*2]
			bottom := strings.Repeat(".", faceCols)
			if row*2+1 < faceRows {
				bottom = glyph[row*2+1]
			}
			for col := 0; col < faceCols; col++ {
				switch {
				case top[col] == '#' && bottom[col] == '#':
					rows[row].WriteString("█")
				case top[col] == '#':
					rows[row].WriteString("▀")
				case bottom[col] == '#':
					rows[row].WriteString("▄")
				default:
					rows[row].WriteByte(' ')
				}
			}
		}
	}
	out := make([]string, faceLines)
	for i := range rows {
		out[i] = rows[i].String()
	}
	return out
}

// faceCursor is the cursor beside a line set in the face: one column, as tall as a capital.
var faceCursor = [faceLines]string{"█", "█", "█", "▀"}
