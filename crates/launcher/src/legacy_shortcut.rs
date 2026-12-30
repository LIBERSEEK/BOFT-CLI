use std::error::Error;
use std::fs;
#[cfg(target_os = "macos")]
use std::io;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

#[cfg(target_os = "macos")]
pub(super) fn remove() -> Result<Vec<PathBuf>, Box<dyn Error>> {
    let bundle = super::macos_shortcut_bundle_path()?.with_file_name("codexhost.app");
    Ok(remove_macos_bundle(&bundle)?
        .then_some(bundle)
        .into_iter()
        .collect())
}

#[cfg(target_os = "macos")]
fn remove_macos_bundle(bundle: &Path) -> io::Result<bool> {
    if !fs::symlink_metadata(bundle).is_ok_and(|metadata| metadata.is_dir())
        || !super::is_managed_macos_shortcut(bundle)
    {
        return Ok(false);
    }
    // The marker is shared with upstream. The generated launcher's npm paths identify BOFT
    // even after npm has removed the referenced files.
    let Ok(script) = fs::read_to_string(bundle.join("Contents/MacOS/codexhost")) else {
        return Ok(false);
    };
    let owned = script.lines().any(|line| {
        let Some(command) = line
            .strip_prefix("  exec '")
            .and_then(|line| line.strip_suffix("' \"$@\""))
        else {
            return false;
        };
        [
            "/@liberseek/boft-cli/bin/boft.js",
            "/@liberseek/boft-cli/bin/codexhost.js",
            "/@liberseek/boft-cli-darwin-arm64/bin/codexhost",
            "/@liberseek/boft-cli-darwin-x64/bin/codexhost",
        ]
        .iter()
        .any(|path| command.ends_with(path))
    });
    if !owned {
        return Ok(false);
    }
    removed(fs::remove_dir_all(bundle))
}

#[cfg(target_os = "windows")]
pub(super) fn remove() -> Result<Vec<PathBuf>, Box<dyn Error>> {
    let mut paths = Vec::new();
    for current in super::windows_shortcut_paths()? {
        let Some(directory) = current.parent() else {
            continue;
        };
        let entries = match fs::read_dir(directory) {
            Ok(entries) => entries,
            Err(error) if error.kind() == ErrorKind::NotFound => continue,
            Err(error) => return Err(error.into()),
        };
        for entry in entries {
            let entry = entry?;
            if entry.file_name().eq_ignore_ascii_case("CodexHost.lnk")
                && entry.file_type()?.is_file()
            {
                let path = entry.path();
                if remove_windows_link(&path)? {
                    paths.push(path);
                }
            }
        }
    }
    Ok(paths)
}

#[cfg(target_os = "windows")]
fn remove_windows_link(path: &Path) -> Result<bool, Box<dyn Error>> {
    let script = format!(
        r"$ErrorActionPreference = 'Stop';
        $path = {};
        $link = (New-Object -ComObject WScript.Shell).CreateShortcut($path);
        if ($link.Arguments -ne '--start-menu' -or
            $link.TargetPath -notmatch '[\\/]@liberseek[\\/]boft-cli(?:-win32-(?:x64|arm64))?[\\/]bin[\\/]codexhost\.exe$') {{ exit 3 }}
        Remove-Item -LiteralPath $path -ErrorAction Stop",
        super::powershell_single_quote(&path.to_string_lossy()),
    );
    match super::run_shortcut_script(&script)?.code() {
        Some(0) => Ok(true),
        Some(3) => Ok(false),
        _ => Err(format!(
            "could not inspect or remove legacy shortcut {}",
            path.display()
        )
        .into()),
    }
}

#[cfg(target_os = "macos")]
fn removed(result: io::Result<()>) -> io::Result<bool> {
    match result {
        Ok(()) => Ok(true),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(false),
        Err(error) => Err(error),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(target_os = "macos")]
    #[test]
    fn removes_only_legacy_macos_bundles_with_boft_targets() {
        let directory =
            std::env::temp_dir().join(format!("boft-legacy-app-{}", std::process::id()));
        let bundle = directory.join("codexhost.app");
        let script = bundle.join("Contents/MacOS/codexhost");
        let marker = bundle
            .join("Contents/Resources")
            .join(super::super::MACOS_MARKER_FILE);
        fs::create_dir_all(script.parent().unwrap()).unwrap();
        fs::create_dir_all(marker.parent().unwrap()).unwrap();
        fs::write(marker, "{}").unwrap();
        for (target, owned) in [
            ("/npm/@codexhost/cli-darwin-arm64/bin/codexhost", false),
            (
                "/npm/@liberseek/boft-cli-darwin-arm64-copy/bin/codexhost",
                false,
            ),
            ("/usr/local/bin/codexhost", false),
            ("/Alice's npm/@liberseek/boft-cli/bin/codexhost.js", true),
        ] {
            let wrapper = owned.then(|| Path::new(target));
            let executable = if owned {
                "/usr/local/bin/codexhost"
            } else {
                target
            };
            fs::write(
                &script,
                super::super::macos_shortcut_launcher_script(
                    Some(Path::new("/usr/bin/node")),
                    wrapper,
                    Path::new(executable),
                ),
            )
            .unwrap();
            assert_eq!(remove_macos_bundle(&bundle).unwrap(), owned);
            assert_eq!(bundle.exists(), !owned);
        }
        fs::remove_dir_all(directory).unwrap();
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn removes_only_legacy_windows_links_with_boft_targets() {
        let directory =
            std::env::temp_dir().join(format!("boft-legacy-link-{}", std::process::id()));
        fs::create_dir_all(&directory).unwrap();
        let link = directory.join("CodexHost.lnk");
        for (target, owned) in [
            (
                r"node_modules\@codexhost\cli-win32-x64\bin\codexhost.exe",
                false,
            ),
            (
                r"node_modules\@liberseek\boft-cli-win32-x64-copy\bin\codexhost.exe",
                false,
            ),
            (r"Programs\codexhost\bin\codexhost.exe", false),
            (
                r"node_modules\@liberseek\boft-cli-win32-x64\bin\codexhost.exe",
                true,
            ),
            (
                r"node_modules\@LIBERSEEK\BOFT-CLI-WIN32-ARM64\bin\codexhost.exe",
                true,
            ),
        ] {
            let script = super::super::build_windows_shortcut_script(
                &link,
                &directory.join(target),
                &directory,
            );
            assert!(
                super::super::run_shortcut_script(&script)
                    .unwrap()
                    .success()
            );
            assert_eq!(remove_windows_link(&link).unwrap(), owned);
            assert_eq!(link.exists(), !owned);
        }
        fs::remove_dir_all(directory).unwrap();
    }
}
