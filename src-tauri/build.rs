fn main() {
    println!("cargo:rerun-if-env-changed=CETRO_GITHUB_REPOSITORY");
    if std::env::var_os("CARGO_FEATURE_DESKTOP").is_some() {
        tauri_build::build()
    }
}
