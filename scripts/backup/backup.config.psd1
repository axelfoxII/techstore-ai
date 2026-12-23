@{
    Root            = 'G:\misproyectos\techstore-ai-backups\v2'
    RepoRoot        = 'G:\misproyectos\techstore-ai'
    BackendRoot     = 'G:\misproyectos\techstore-ai\backend'
    AgeExe          = 'C:\Users\Alex\AppData\Local\Microsoft\WinGet\Packages\FiloSottile.age_Microsoft.Winget.Source_8wekyb3d8bbwe\age\age.exe'
    AgeKeygenExe    = 'C:\Users\Alex\AppData\Local\Microsoft\WinGet\Packages\FiloSottile.age_Microsoft.Winget.Source_8wekyb3d8bbwe\age\age-keygen.exe'
    IdentityFile    = 'C:\Users\Alex\.age\techstore-t19.key'
    RecipientFile   = 'G:\misproyectos\techstore-ai-backups\v2\catalog\recipient.txt'
    # D-01 (T19-R1): el disco externo G: es el unico destino. Sin nube.
    StoragePolicy   = 'single-external-disk'
    Destination     = 'G:'
    Volume          = 'techstore-t16-dynamodb-data'
    Container       = 'techstore-t16-dynamodb'
    Retention       = @{ Daily = 14; Weekly = 8; Monthly = 12 }
    MinFreeGB       = 2
    ExcludeDirs     = @('node_modules', 'dist', '.git', '.angular', 'coverage')
    ExcludeFiles    = @('.env')
    ToolVersion     = '1.0.0'
}
