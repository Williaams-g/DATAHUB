# 🚀 Guía de Deploy — DataHub

## Resumen
DataHub usa **Supabase** como base de datos (gratis) y **Vercel** como hosting (gratis).
Resultado: una URL pública tipo `datahub-tuusuario.vercel.app` accesible desde cualquier dispositivo.

---

## Paso 1 · Crear proyecto en Supabase (5 min)

1. Ve a [supabase.com](https://supabase.com) y crea una cuenta (puedes usar tu Google)
2. Crea un **New Project**:
   - Nombre: `datahub`
   - Password: lo que quieras (guárdalo)
   - Region: South America (São Paulo) ← el más cercano
3. Espera ~1 minuto a que se cree
4. Ve a **SQL Editor** (menú izquierdo)
5. Crea un **New Query**
6. Copia y pega TODO el contenido del archivo `supabase_setup.sql`
7. Presiona **Run** ✅
8. Ve a **Settings → API** y copia:
   - `Project URL` → algo como `https://xxxxx.supabase.co`
   - `anon / public key` → un token largo que empieza con `eyJ...`

---

## Paso 2 · Subir el código a GitHub (5 min)

1. Ve a [github.com](https://github.com) y crea un repositorio nuevo:
   - Nombre: `datahub`
   - Visibilidad: Public o Private (ambos funcionan)
   - NO marques "Add README"
2. En tu PC, abre la terminal (o Git Bash) en la carpeta del proyecto:

```bash
cd datahub
git init
git add .
git commit -m "DataHub v1"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/datahub.git
git push -u origin main
```

> 💡 Si no tienes Git instalado, puedes subir los archivos directamente
> desde la web de GitHub arrastrándolos al repositorio.

---

## Paso 3 · Deploy en Vercel (3 min)

1. Ve a [vercel.com](https://vercel.com) y entra con tu cuenta de GitHub
2. Click en **Add New → Project**
3. Selecciona el repositorio `datahub`
4. En **Environment Variables**, agrega estas dos:

| Nombre                     | Valor                               |
|---------------------------|-------------------------------------|
| `VITE_SUPABASE_URL`       | Tu Project URL de Supabase          |
| `VITE_SUPABASE_ANON_KEY`  | Tu anon/public key de Supabase      |

5. Click en **Deploy**
6. Espera ~1 minuto ✅
7. Vercel te da una URL tipo: `https://datahub-xxxxx.vercel.app`

---

## Paso 4 · Probar

1. Abre la URL desde tu PC o celular
2. Sube un archivo Excel
3. Los datos se guardan en Supabase automáticamente
4. Cualquiera con la URL puede ver los dashboards

---

## Extras opcionales

### Dominio personalizado
En Vercel → Settings → Domains puedes conectar un dominio propio si tienes uno.

### Proteger la subida de datos
Si quieres que solo tú puedas subir archivos pero otros solo vean:
- Puedes agregar autenticación de Supabase (Supabase Auth)
- O simplemente agregar un password en la UI

### Probar en local
```bash
cd datahub
npm install
cp .env.example .env
# Editar .env con tus credenciales de Supabase
npm run dev
```
Se abre en `http://localhost:5173`

---

## Solución de problemas

| Problema | Solución |
|----------|----------|
| "Error al guardar en Supabase" | Revisa que las variables de entorno estén bien en Vercel |
| No carga datos | Verifica que ejecutaste el SQL en Supabase |
| Pantalla en blanco | Abre la consola del navegador (F12) y revisa errores |
| Vercel falla el build | Asegúrate de que `package.json` tiene las dependencias correctas |

---

¡Listo! Tu DataHub está en la nube 🎉
