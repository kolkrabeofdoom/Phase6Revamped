/// Reines Fenster um das Browserspiel: keine Befehle, keine Plugins, keine Rechte.
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("Fenster konnte nicht gestartet werden");
}
