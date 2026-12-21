# -*- coding: utf-8 -*-
import json, hashlib, html
from content import FUNDAMENTOS, GUIDED
from audits import build_audits

SALT = "ewpt-curl-lab-2026"
def fhex(*parts):
    return hashlib.md5((SALT+"|".join(parts)).encode()).hexdigest()[:8]
def mkflag(idv, kind):
    tag = "usr" if kind=="user" else "root"
    return "FLAG{"+idv+"-"+tag+"-"+fhex(idv,kind)+"}"

# ---- Guided: compute flags + fill terminals ----
guided_out=[]
for ex in GUIDED:
    uf = mkflag(ex["id"],"user"); rf = mkflag(ex["id"],"root")
    term = ex["termTemplate"].replace("{USER_FLAG}",uf).replace("{ROOT_FLAG}",rf)
    guided_out.append({
        "id":ex["id"],"num":ex["num"],
        "titleEs":ex["titleEs"],"titleEn":ex["titleEn"],
        "owasp":ex["owasp"],"cwe":ex["cwe"],"cvss":ex["cvss"],"endpoint":ex["endpoint"],
        "sevEs":ex["sevEs"],"sevEn":ex["sevEn"],
        "escenarioEs":ex["escenarioEs"],"escenarioEn":ex["escenarioEn"],
        "objetivoEs":ex["objetivoEs"],"objetivoEn":ex["objetivoEn"],
        "steps":ex["steps"],"terminal":term,
        "notaEs":ex["notaEs"],"notaEn":ex["notaEn"],
        "userFlag":uf,"rootFlag":rf,
    })

# Fundamentos (no flags)
fund = dict(FUNDAMENTOS)

# ---- Audits: compute flags + fill outputs ----
audits = build_audits()
for a in audits:
    for tk in a["tasks"]:
        uf = mkflag(tk["id"],"user"); rf = mkflag(tk["id"],"root")
        tk["out"] = tk["out"].replace("{U}",uf).replace("{R}",rf)
        tk["userFlag"]=uf; tk["rootFlag"]=rf

# OWASP groups for sidebar ordering
owasp_groups = [
    ("A01:2021","Pérdida de Control de Acceso","Broken Access Control"),
    ("A03:2021","Inyección","Injection"),
    ("A04:2021","Diseño Inseguro","Insecure Design"),
    ("A05:2021","Configuración Incorrecta","Security Misconfiguration"),
    ("A10:2021","SSRF","SSRF"),
]

DATA = {
    "fundamentos": fund,
    "guided": guided_out,
    "audits": audits,
    "owaspGroups": owasp_groups,
    "levels": [
        {"xp":0,"es":"Aprendiz","en":"Apprentice"},
        {"xp":500,"es":"Explorador","en":"Explorer"},
        {"xp":1500,"es":"Analista Jr","en":"Jr Analyst"},
        {"xp":3500,"es":"Pentester","en":"Pentester"},
        {"xp":6500,"es":"Red Teamer","en":"Red Teamer"},
        {"xp":10000,"es":"Maestro OWASP","en":"OWASP Master"},
    ],
    "xpGuidedUser":50,"xpGuidedRoot":100,
    "xpAuditUser":30,"xpAuditRoot":60,
}

GLOSSARY = [
 ("SSRF","Server-Side Request Forgery: el servidor hace una peticion a una URL que controla el atacante.","Server-Side Request Forgery: the server makes a request to an attacker-controlled URL."),
 ("LFI","Local File Inclusion: lectura de ficheros locales del servidor.","Local File Inclusion: reading local files from the server."),
 ("IDOR","Insecure Direct Object Reference: acceder a recursos ajenos cambiando un identificador.","Accessing other users' resources by changing an identifier."),
 ("XXE","XML External Entity: abuso de entidades externas en el parser XML.","Abuse of external entities in the XML parser."),
 ("XSS","Cross-Site Scripting: inyeccion de JavaScript que se ejecuta en el navegador de la victima.","JavaScript injection that runs in the victim's browser."),
 ("SQLi","SQL Injection: inyeccion de SQL por concatenar entrada sin parametrizar.","SQL injection from concatenating unparameterised input."),
 ("CSRF","Cross-Site Request Forgery: forzar acciones con la sesion de la victima desde otro sitio.","Forcing actions with the victim's session from another site."),
 ("TOCTOU","Time-Of-Check to Time-Of-Use: condicion de carrera entre comprobar y usar un recurso.","Race condition between checking and using a resource."),
 ("Mass assignment","Asignar campos no previstos (p. ej. rol) que el servidor acepta sin filtrar.","Assigning unexpected fields (e.g. role) the server accepts without filtering."),
 ("WSTG","Web Security Testing Guide de OWASP: metodologia de pruebas web.","OWASP's Web Security Testing Guide: a web testing methodology."),
 ("CWE","Common Weakness Enumeration: catalogo de tipos de debilidad.","Common Weakness Enumeration: a catalogue of weakness types."),
 ("CVSS","Common Vulnerability Scoring System: puntuacion de severidad 0-10.","Common Vulnerability Scoring System: 0-10 severity score."),
 ("Flag","Marca FLAG{...} que demuestra que lograste el objetivo.","A FLAG{...} marker proving you reached the objective."),
 ("_token","Token CSRF de Laravel incrustado en los formularios.","Laravel's CSRF token embedded in forms."),
]

CHEATSHEET = [
 ("-s","Modo silencioso (sin barra de progreso).","Silent mode (no progress bar)."),
 ("-o FICH / -O","Guarda la respuesta en un fichero.","Save the response to a file."),
 ("-I","Solo cabeceras (HEAD).","Headers only (HEAD)."),
 ("-i","Cabeceras de la respuesta y cuerpo, con la peticion normal.","Response headers and body, with the normal request."),
 ("-v","Peticion (>) y respuesta (<) por stderr. Para grep: 2>&1.","Request (>) and response (<) on stderr. For grep: 2>&1."),
 ("--trace-ascii -","Todo lo enviado y recibido, byte a byte.","Everything sent and received, byte by byte."),
 ("-w '%{http_code}'","Imprime el codigo de estado (u otras variables) al final.","Print the status code (or other variables) at the end."),
 ("-X METODO","Cambia el metodo: PUT, DELETE, PROPFIND... Con -d, -F, -T o -I sobra.","Changes the method: PUT, DELETE, PROPFIND... Not needed with -d, -F, -T or -I."),
 ("-u 'usuario:clave'","Basic Auth. Comillas simples: protegen $ y !.","Basic Auth. Single quotes protect $ and !."),
 ("-H 'Cabecera: valor'","Añade una cabecera (Authorization, Origin, Content-Type).","Add a header."),
 ("-b / -c fich","Enviar / guardar cookies (mantener sesion).","Send / save cookies (keep session)."),
 ("-d / --data","Cuerpo de la peticion (POST).","Request body (POST)."),
 ("--json '{...}'","JSON por POST con su Content-Type y Accept.","JSON over POST with its Content-Type and Accept."),
 ("--data-binary @fich","Cuerpo tal cual, con saltos de linea (-d @fich los quita).","Body as is, keeping newlines (-d @file strips them)."),
 ("-T fich URL","Sube con PUT (WebDAV).","Upload with PUT (WebDAV)."),
 ("--path-as-is","No resuelve ../ antes de enviar (path traversal).","Does not resolve ../ before sending (path traversal)."),
 ("-A / -e","User-Agent / Referer.","User-Agent / Referer."),
 ("-f","Con 4xx/5xx sale con codigo 22 y sin cuerpo.","On 4xx/5xx exits with code 22 and no body."),
 ("--data-urlencode","Codifica el campo de forma segura.","Safely URL-encode the field."),
 ("-G","Convierte los --data en query string (GET).","Turn --data into a GET query string."),
 ("-F campo=@fich","Subida multipart/form-data.","Multipart/form-data upload."),
 ("-L","Sigue redirecciones 3xx.","Follow 3xx redirects."),
 ("-k","Ignora errores de certificado (solo lab).","Ignore cert errors (lab only)."),
 ("grep -oP 'FLAG\\{[^}]+\\}'","Extrae la flag de la respuesta.","Pull the flag out of the response."),
 ("T=$(curl ... | grep -oP ...)","Guarda un valor (token) en una variable.","Store a value (token) in a variable."),
]

WSTG = [
 ("WSTG-INFO","Recopilacion de informacion","Fingerprint, robots.txt, metadatos, rutas.","Information gathering","Fingerprint, robots.txt, metadata, paths."),
 ("WSTG-CONF","Gestion de configuracion","Cabeceras, ficheros de respaldo, .env, metodos HTTP.","Configuration mgmt","Headers, backup files, .env, HTTP methods."),
 ("WSTG-IDNT","Gestion de identidades","Enumeracion de usuarios, definicion de roles.","Identity mgmt","User enumeration, role definitions."),
 ("WSTG-ATHN","Autenticacion","Credenciales por defecto, lockout, reset de password.","Authentication","Default creds, lockout, password reset."),
 ("WSTG-ATHZ","Autorizacion","IDOR, path traversal, escalada de privilegios.","Authorization","IDOR, path traversal, privilege escalation."),
 ("WSTG-SESS","Gestion de sesiones","Atributos de cookie, fijacion, logout, CSRF.","Session mgmt","Cookie attributes, fixation, logout, CSRF."),
 ("WSTG-INPV","Validacion de entradas","SQLi, XSS, inyeccion de comandos, SSTI.","Input validation","SQLi, XSS, command injection, SSTI."),
 ("WSTG-ERRH / CRYP","Errores y criptografia","Errores verbosos, TLS debil, JWT alg=none.","Error handling & crypto","Verbose errors, weak TLS, JWT alg=none."),
 ("WSTG-BUSL","Logica de negocio","Manipulacion de precio, salto de flujo, abuso de limites.","Business logic","Price tampering, workflow bypass, limit abuse."),
 ("WSTG-CLNT","Lado cliente","DOM XSS, CORS, postMessage, clickjacking.","Client-side","DOM XSS, CORS, postMessage, clickjacking."),
]

DATA["glossary"]=GLOSSARY
DATA["cheatsheet"]=CHEATSHEET
DATA["wstg"]=WSTG

data_json = json.dumps(DATA, ensure_ascii=False)

# counts for report
n_guided=len(guided_out)
n_audits=len(audits)
n_tasks=sum(len(a["tasks"]) for a in audits)
print("GUIDED:",n_guided,"AUDITS:",n_audits,"TASKS:",n_tasks)

with open("data.json","w",encoding="utf-8") as f:
    f.write(data_json)
