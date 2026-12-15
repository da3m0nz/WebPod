//! Text folding for WebPod's Persian find, compiled to WebAssembly.
//!
//! The same rules as `src/modules/find/normalize.ts`: Arabic and Persian
//! forms of a letter match (ي/ی, ك/ک, ة/ه, أ/إ/آ/ا, ؤ/و), Persian and Arabic
//! digits become 0–9, and spaces, half-spaces, tatweel and short vowels are
//! dropped. Latin letters ignore case. Text is UTF-16, as in JavaScript, so
//! offsets map straight back to the page's text nodes.
//!
//! Interface (no bindings library, to keep the module small):
//! `fold_input(units, chunks)` reserves room and returns a pointer to the
//! input text; `fold_lengths()` points at the chunk lengths; `fold_run()`
//! folds and returns the output length; `fold_text()`, `fold_chunk()` and
//! `fold_offset()` point at the results.

use std::cell::RefCell;

#[derive(Default)]
struct State {
    input: Vec<u16>,
    lengths: Vec<u32>,
    text: Vec<u16>,
    chunk: Vec<u32>,
    offset: Vec<u32>,
}

thread_local! {
    static STATE: RefCell<State> = RefCell::new(State::default());
}

/// ZWNJ, ZWJ, LRM, RLM, tatweel, Arabic short vowels and Quranic marks.
#[inline]
fn dropped(c: u16) -> bool {
    matches!(c, 0x200c..=0x200f | 0x0640 | 0x064b..=0x065f | 0x0670 | 0x06d6..=0x06ed)
}

/// JavaScript's `\s`.
#[inline]
fn space(c: u16) -> bool {
    matches!(
        c,
        0x09..=0x0d | 0x20 | 0xa0 | 0x1680 | 0x2000..=0x200a | 0x2028 | 0x2029 | 0x202f | 0x205f | 0x3000 | 0xfeff
    )
}

/// One UTF-16 unit folded into `out` (zero, one or, for a few capitals, two units).
#[inline]
pub fn fold_unit(c: u16, out: &mut impl FnMut(u16)) {
    if dropped(c) || space(c) {
        return;
    }
    match c {
        0x06f0..=0x06f9 => out(c - 0x06f0 + b'0' as u16),
        0x0660..=0x0669 => out(c - 0x0660 + b'0' as u16),
        0x064a | 0x0649 | 0x0626 => out(0x06cc), // ي ى ئ → ی
        0x0643 => out(0x06a9),                   // ك → ک
        0x0629 | 0x06c0 => out(0x0647),          // ة ۀ → ه
        0x0624 => out(0x0648),                   // ؤ → و
        0x0623 | 0x0625 | 0x0622 | 0x0671 => out(0x0627), // أ إ آ ٱ → ا
        0x41..=0x5a => out(c + 32), // A–Z
        0..=0x7f => out(c),
        0xd800..=0xdfff => out(c), // half of a pair: as JavaScript, unchanged
        _ => match char::from_u32(c as u32) {
            Some(ch) => {
                let mut buf = [0u16; 2];
                for low in ch.to_lowercase() {
                    for u in low.encode_utf16(&mut buf) {
                        out(*u);
                    }
                }
            }
            None => out(c),
        },
    }
}

/// Fold chunks of UTF-16 text, keeping where each folded unit came from.
pub fn fold_chunks(input: &[u16], lengths: &[u32], text: &mut Vec<u16>, chunk: &mut Vec<u32>, offset: &mut Vec<u32>) {
    text.clear();
    chunk.clear();
    offset.clear();
    text.reserve(input.len());
    chunk.reserve(input.len());
    offset.reserve(input.len());
    let mut at = 0usize;
    for (ci, &len) in lengths.iter().enumerate() {
        let end = (at + len as usize).min(input.len());
        for (i, &c) in input[at..end].iter().enumerate() {
            fold_unit(c, &mut |u| {
                text.push(u);
                chunk.push(ci as u32);
                offset.push(i as u32);
            });
        }
        at = end;
    }
}

#[no_mangle]
pub extern "C" fn fold_input(units: u32, chunks: u32) -> *mut u16 {
    STATE.with(|s| {
        let mut s = s.borrow_mut();
        s.input.clear();
        s.input.resize(units as usize, 0);
        s.lengths.clear();
        s.lengths.resize(chunks as usize, 0);
        s.input.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn fold_lengths() -> *mut u32 {
    STATE.with(|s| s.borrow_mut().lengths.as_mut_ptr())
}

#[no_mangle]
pub extern "C" fn fold_run() -> u32 {
    STATE.with(|s| {
        let s = &mut *s.borrow_mut();
        fold_chunks(&s.input, &s.lengths, &mut s.text, &mut s.chunk, &mut s.offset);
        // Let go of a big page's input once it is folded.
        if s.input.capacity() > 1 << 20 {
            s.input = Vec::new();
        }
        s.text.len() as u32
    })
}

#[no_mangle]
pub extern "C" fn fold_text() -> *const u16 {
    STATE.with(|s| s.borrow().text.as_ptr())
}

#[no_mangle]
pub extern "C" fn fold_chunk() -> *const u32 {
    STATE.with(|s| s.borrow().chunk.as_ptr())
}

#[no_mangle]
pub extern "C" fn fold_offset() -> *const u32 {
    STATE.with(|s| s.borrow().offset.as_ptr())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fold(s: &str) -> String {
        let units: Vec<u16> = s.encode_utf16().collect();
        let (mut t, mut c, mut o) = (Vec::new(), Vec::new(), Vec::new());
        fold_chunks(&units, &[units.len() as u32], &mut t, &mut c, &mut o);
        String::from_utf16(&t).unwrap()
    }

    #[test]
    fn folds_like_the_typescript() {
        assert_eq!(fold("می خواهم"), "میخواهم");
        assert_eq!(fold("مي‌خواهم"), "میخواهم");
        assert_eq!(fold("كتاب ۱۲۳ ١٢٣"), "کتاب123123");
        assert_eq!(fold("Hello WORLD"), "helloworld");
        assert_eq!(fold("سَلامـ"), "سلام");
        assert_eq!(fold("أإآٱ ؤ ة"), "ااااوه");
    }

    #[test]
    fn keeps_the_map() {
        let units: Vec<u16> = "a b".encode_utf16().chain("c".encode_utf16()).collect();
        let (mut t, mut c, mut o) = (Vec::new(), Vec::new(), Vec::new());
        fold_chunks(&units, &[3, 1], &mut t, &mut c, &mut o);
        assert_eq!(String::from_utf16(&t).unwrap(), "abc");
        assert_eq!(c, vec![0, 0, 1]);
        assert_eq!(o, vec![0, 2, 0]);
    }
}
