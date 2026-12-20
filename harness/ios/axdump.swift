// Walks Safari's web area in the macOS accessibility tree (what VoiceOver reads) and prints one line per item
// VoiceOver would stop on: role description, name, value, state. Usage: swift axdump.swift
import Cocoa
import ApplicationServices
func attr(_ e: AXUIElement, _ a: String) -> AnyObject? { var v: AnyObject?; return AXUIElementCopyAttributeValue(e, a as CFString, &v) == .success ? v : nil }
func str(_ e: AXUIElement, _ a: String) -> String { if let s = attr(e, a) as? String { return s.trimmingCharacters(in: .whitespacesAndNewlines) }; if let n = attr(e, a) as? NSNumber { return n.stringValue }; return "" }
guard let app = NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Safari").first else { print("no safari"); exit(1) }
let root = AXUIElementCreateApplication(app.processIdentifier)
func find(_ e: AXUIElement, _ depth: Int) -> AXUIElement? {
  if str(e, "AXRole") == "AXWebArea" { return e }
  if depth > 30 { return nil }
  for c in (attr(e, "AXChildren") as? [AXUIElement]) ?? [] { if let w = find(c, depth + 1) { return w } }
  return nil
}
guard let web = find(root, 0) else { print("no web area"); exit(1) }
var n = 0
let skip: Set<String> = ["AXGroup", "AXGenericElement", "AXSection", "AXUnknown"]
func walk(_ e: AXUIElement, _ depth: Int) {
  let role = str(e, "AXRole"), rd = str(e, "AXRoleDescription"), title = str(e, "AXTitle"), desc = str(e, "AXDescription")
  var val = str(e, "AXValue"); if role == "AXStaticText" && val.isEmpty { val = desc }
  let hidden = (attr(e, "AXHidden") as? Bool) ?? false
  if hidden { return }
  let kids = (attr(e, "AXChildren") as? [AXUIElement]) ?? []
  let named = !(title + desc + val).isEmpty
  let landmark = role == "AXGroup" && (str(e, "AXSubrole").hasPrefix("AXLandmark") || str(e, "AXSubrole") == "AXApplicationDialog")
  if (!skip.contains(role) || landmark) && (named || role != "AXStaticText") {
    var bits: [String] = []
    var st: [String] = []
    if role == "AXCheckBox" || str(e, "AXSubrole") == "AXToggle" { st.append(val == "1" ? "선택됨" : "선택 안 됨"); val = "" }
    for p in [title, desc, role == "AXStaticText" ? val : (val != title && val != desc ? val : "")] where !p.isEmpty && !bits.contains(p) { bits.append(p) }
    if let s = attr(e, "AXSelected") as? Bool, s, role != "AXStaticText" { st.append("선택됨") }
    if (attr(e, "AXEnabled") as? Bool) == false { st.append("흐리게 표시됨") }
    if let req = attr(e, "AXRequired") as? Bool, req { st.append("필수") }
    if str(e, "AXSubrole") == "AXApplicationDialog" || (attr(e, "AXModal") as? Bool) == true { st.append("대화상자") }
    let line = ([bits.joined(separator: ", "), role == "AXStaticText" ? "" : rd] + st).filter { !$0.isEmpty }.joined(separator: ", ")
    if !line.isEmpty { n += 1; print(String(repeating: " ", count: min(depth, 12)) + line) }
    if role == "AXButton" || role == "AXLink" || role == "AXTextField" || role == "AXTextArea" || role == "AXCheckBox" || role == "AXRadioButton" || role == "AXPopUpButton" { if named { return } }
  }
  for c in kids { walk(c, depth + 1) }
}
walk(web, 0)
FileHandle.standardError.write("items: \(n)\n".data(using: .utf8)!)
