export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      auditorias_empleados: {
        Row: {
          accion: string
          creado_en: string
          detalle: string
          empleado_id: string
          folio_id: string
          id: string
          reparacion_id: string | null
          sucursal_id: string
        }
        Insert: {
          accion: string
          creado_en?: string
          detalle: string
          empleado_id: string
          folio_id: string
          id?: string
          reparacion_id?: string | null
          sucursal_id: string
        }
        Update: {
          accion?: string
          creado_en?: string
          detalle?: string
          empleado_id?: string
          folio_id?: string
          id?: string
          reparacion_id?: string | null
          sucursal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_auditorias_empleados_empleado"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_auditorias_empleados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_empleados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_empleados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_empleados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_empleados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_empleados_reparacion_folio"
            columns: ["reparacion_id", "folio_id"]
            isOneToOne: false
            referencedRelation: "reparaciones"
            referencedColumns: ["id", "folio_id"]
          },
        ]
      }
      auditorias_tecnicos: {
        Row: {
          accion: string
          creado_en: string
          detalle: string
          folio_id: string
          id: string
          reparacion_id: string | null
          sucursal_id: string
          tecnico_id: string
        }
        Insert: {
          accion: string
          creado_en?: string
          detalle: string
          folio_id: string
          id?: string
          reparacion_id?: string | null
          sucursal_id: string
          tecnico_id: string
        }
        Update: {
          accion?: string
          creado_en?: string
          detalle?: string
          folio_id?: string
          id?: string
          reparacion_id?: string | null
          sucursal_id?: string
          tecnico_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_auditorias_tecnicos_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_tecnicos_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_tecnicos_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_tecnicos_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_tecnicos_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_auditorias_tecnicos_reparacion_folio"
            columns: ["reparacion_id", "folio_id"]
            isOneToOne: false
            referencedRelation: "reparaciones"
            referencedColumns: ["id", "folio_id"]
          },
          {
            foreignKeyName: "fk_auditorias_tecnicos_tecnico"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "tecnicos"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias_reparacion: {
        Row: {
          id: string
          nombre: string
          orden_visual: number
        }
        Insert: {
          id?: string
          nombre: string
          orden_visual: number
        }
        Update: {
          id?: string
          nombre?: string
          orden_visual?: number
        }
        Relationships: []
      }
      cotizaciones: {
        Row: {
          cotizada_por_tecnico_id: string
          creado_en: string
          estado_cotizacion: Database["public"]["Enums"]["estado_respuesta_cotizacion"]
          estado_recotizacion:
            | Database["public"]["Enums"]["estado_respuesta_cotizacion"]
            | null
          id: string
          monto_honorarios: number
          monto_refacciones_adicionales: number | null
          monto_honorarios_adicionales: number | null
          monto_recotizacion: number | null
          monto_refacciones: number
          motivo_recotizacion: string | null
          recotizacion_respondida_en: string | null
          recotizada_por_tecnico_id: string | null
          recotizado_en: string | null
          reparacion_id: string
          respondido_en: string | null
        }
        Insert: {
          cotizada_por_tecnico_id: string
          creado_en?: string
          estado_cotizacion?: Database["public"]["Enums"]["estado_respuesta_cotizacion"]
          estado_recotizacion?:
            | Database["public"]["Enums"]["estado_respuesta_cotizacion"]
            | null
          id?: string
          monto_honorarios: number
          monto_refacciones_adicionales?: number | null
          monto_honorarios_adicionales?: number | null
          monto_recotizacion?: never
          monto_refacciones: number
          motivo_recotizacion?: string | null
          recotizacion_respondida_en?: string | null
          recotizada_por_tecnico_id?: string | null
          recotizado_en?: string | null
          reparacion_id: string
          respondido_en?: string | null
        }
        Update: {
          cotizada_por_tecnico_id?: string
          creado_en?: string
          estado_cotizacion?: Database["public"]["Enums"]["estado_respuesta_cotizacion"]
          estado_recotizacion?:
            | Database["public"]["Enums"]["estado_respuesta_cotizacion"]
            | null
          id?: string
          monto_honorarios?: number
          monto_refacciones_adicionales?: number | null
          monto_honorarios_adicionales?: number | null
          monto_recotizacion?: never
          monto_refacciones?: number
          motivo_recotizacion?: string | null
          recotizacion_respondida_en?: string | null
          recotizada_por_tecnico_id?: string | null
          recotizado_en?: string | null
          reparacion_id?: string
          respondido_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_cotizaciones_reparacion"
            columns: ["reparacion_id"]
            isOneToOne: true
            referencedRelation: "reparaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_cotizaciones_tecnico"
            columns: ["cotizada_por_tecnico_id"]
            isOneToOne: false
            referencedRelation: "tecnicos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_cotizaciones_tecnico_recotizacion"
            columns: ["recotizada_por_tecnico_id"]
            isOneToOne: false
            referencedRelation: "tecnicos"
            referencedColumns: ["id"]
          },
        ]
      }
      empleados: {
        Row: {
          activo: boolean
          actualizado_en: string
          creado_en: string
          id: string
          nip_hash: string
          nombre_completo: string
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          id?: string
          nip_hash: string
          nombre_completo: string
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          id?: string
          nip_hash?: string
          nombre_completo?: string
        }
        Relationships: []
      }
      estados_fisicos_recepcion: {
        Row: {
          creado_en: string
          danos_seleccionados: string[]
          folio_id: string
          id: string
          observaciones: string | null
        }
        Insert: {
          creado_en?: string
          danos_seleccionados?: string[]
          folio_id: string
          id?: string
          observaciones?: string | null
        }
        Update: {
          creado_en?: string
          danos_seleccionados?: string[]
          folio_id?: string
          id?: string
          observaciones?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_estados_fisicos_recepcion_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_estados_fisicos_recepcion_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_estados_fisicos_recepcion_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_estados_fisicos_recepcion_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_estados_fisicos_recepcion_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      estimaciones_ia: {
        Row: {
          creado_en: string
          id: string
          monto_maximo: number
          monto_minimo: number
          nivel_confianza: Database["public"]["Enums"]["nivel_confianza_ia"]
          reparacion_id: string
        }
        Insert: {
          creado_en?: string
          id?: string
          monto_maximo: number
          monto_minimo: number
          nivel_confianza: Database["public"]["Enums"]["nivel_confianza_ia"]
          reparacion_id: string
        }
        Update: {
          creado_en?: string
          id?: string
          monto_maximo?: number
          monto_minimo?: number
          nivel_confianza?: Database["public"]["Enums"]["nivel_confianza_ia"]
          reparacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_estimaciones_ia_reparacion"
            columns: ["reparacion_id"]
            isOneToOne: true
            referencedRelation: "reparaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      folios: {
        Row: {
          actualizado_en: string
          capacidad: string | null
          cliente_nombre: string
          cliente_telefono: string
          color: string | null
          creado_en: string
          descripcion_problema: string
          entregado_en: string | null
          entregado_por_empleado_id: string | null
          es_urgente: boolean
          estado_global: Database["public"]["Enums"]["estado_global_folio"]
          folio: string
          fuente_identificacion: Database["public"]["Enums"]["fuente_identificacion"]
          id: string
          imei: string | null
          marca: string
          modelo: string
          modelo_catalogo_id: string | null
          numero_modelo: string | null
          numero_serie: string | null
          observaciones_entrega: string | null
          producto_externo_id: string | null
          recibido_por_empleado_id: string
          sucursal_id: string
        }
        Insert: {
          actualizado_en?: string
          capacidad?: string | null
          cliente_nombre: string
          cliente_telefono: string
          color?: string | null
          creado_en?: string
          descripcion_problema: string
          entregado_en?: string | null
          entregado_por_empleado_id?: string | null
          es_urgente?: boolean
          estado_global?: Database["public"]["Enums"]["estado_global_folio"]
          folio?: string
          fuente_identificacion?: Database["public"]["Enums"]["fuente_identificacion"]
          id?: string
          imei?: string | null
          marca: string
          modelo: string
          modelo_catalogo_id?: string | null
          numero_modelo?: string | null
          numero_serie?: string | null
          observaciones_entrega?: string | null
          producto_externo_id?: string | null
          recibido_por_empleado_id: string
          sucursal_id: string
        }
        Update: {
          actualizado_en?: string
          capacidad?: string | null
          cliente_nombre?: string
          cliente_telefono?: string
          color?: string | null
          creado_en?: string
          descripcion_problema?: string
          entregado_en?: string | null
          entregado_por_empleado_id?: string | null
          es_urgente?: boolean
          estado_global?: Database["public"]["Enums"]["estado_global_folio"]
          folio?: string
          fuente_identificacion?: Database["public"]["Enums"]["fuente_identificacion"]
          id?: string
          imei?: string | null
          marca?: string
          modelo?: string
          modelo_catalogo_id?: string | null
          numero_modelo?: string | null
          numero_serie?: string | null
          observaciones_entrega?: string | null
          producto_externo_id?: string | null
          recibido_por_empleado_id?: string
          sucursal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_folios_empleado_entrega"
            columns: ["entregado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_empleado_recepcion"
            columns: ["recibido_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_modelo_catalogo"
            columns: ["modelo_catalogo_id"]
            isOneToOne: false
            referencedRelation: "modelos_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_sucursal"
            columns: ["sucursal_id"]
            isOneToOne: false
            referencedRelation: "sucursales"
            referencedColumns: ["id"]
          },
        ]
      }
      fotografias: {
        Row: {
          creado_en: string
          folio_id: string | null
          id: string
          orden: number
          reparacion_id: string | null
          ruta_storage: string
        }
        Insert: {
          creado_en?: string
          folio_id?: string | null
          id?: string
          orden: number
          reparacion_id?: string | null
          ruta_storage: string
        }
        Update: {
          creado_en?: string
          folio_id?: string | null
          id?: string
          orden?: number
          reparacion_id?: string | null
          ruta_storage?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_fotografias_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fotografias_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fotografias_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fotografias_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fotografias_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fotografias_reparacion"
            columns: ["reparacion_id"]
            isOneToOne: false
            referencedRelation: "reparaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      marcas_catalogo: {
        Row: {
          activo: boolean
          actualizado_en: string
          actualizado_por_admin_id: string | null
          creado_en: string
          creado_por_admin_id: string | null
          creado_por_empleado_id: string | null
          id: string
          nombre: string
          nombre_normalizado: string
          sucursal_origen_id: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          actualizado_por_admin_id?: string | null
          creado_en?: string
          creado_por_admin_id?: string | null
          creado_por_empleado_id?: string | null
          id?: string
          nombre: string
          nombre_normalizado?: string
          sucursal_origen_id?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          actualizado_por_admin_id?: string | null
          creado_en?: string
          creado_por_admin_id?: string | null
          creado_por_empleado_id?: string | null
          id?: string
          nombre?: string
          nombre_normalizado?: string
          sucursal_origen_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_marcas_catalogo_empleado"
            columns: ["creado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_marcas_catalogo_sucursal"
            columns: ["sucursal_origen_id"]
            isOneToOne: false
            referencedRelation: "sucursales"
            referencedColumns: ["id"]
          },
        ]
      }
      modelos_catalogo: {
        Row: {
          activo: boolean
          actualizado_en: string
          actualizado_por_admin_id: string | null
          creado_en: string
          creado_por_admin_id: string | null
          creado_por_empleado_id: string | null
          id: string
          marca_id: string
          nombre: string
          nombre_normalizado: string
          sucursal_origen_id: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          actualizado_por_admin_id?: string | null
          creado_en?: string
          creado_por_admin_id?: string | null
          creado_por_empleado_id?: string | null
          id?: string
          marca_id: string
          nombre: string
          nombre_normalizado?: string
          sucursal_origen_id?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          actualizado_por_admin_id?: string | null
          creado_en?: string
          creado_por_admin_id?: string | null
          creado_por_empleado_id?: string | null
          id?: string
          marca_id?: string
          nombre?: string
          nombre_normalizado?: string
          sucursal_origen_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_modelos_catalogo_empleado"
            columns: ["creado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_modelos_catalogo_marca"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_modelos_catalogo_sucursal"
            columns: ["sucursal_origen_id"]
            isOneToOne: false
            referencedRelation: "sucursales"
            referencedColumns: ["id"]
          },
        ]
      }
      pagos: {
        Row: {
          creado_en: string
          folio_id: string
          id: string
          metodo_pago: Database["public"]["Enums"]["metodo_pago"]
          monto: number
          registrado_por_empleado_id: string
          tipo_pago: Database["public"]["Enums"]["tipo_pago"]
        }
        Insert: {
          creado_en?: string
          folio_id: string
          id?: string
          metodo_pago: Database["public"]["Enums"]["metodo_pago"]
          monto: number
          registrado_por_empleado_id: string
          tipo_pago: Database["public"]["Enums"]["tipo_pago"]
        }
        Update: {
          creado_en?: string
          folio_id?: string
          id?: string
          metodo_pago?: Database["public"]["Enums"]["metodo_pago"]
          monto?: number
          registrado_por_empleado_id?: string
          tipo_pago?: Database["public"]["Enums"]["tipo_pago"]
        }
        Relationships: [
          {
            foreignKeyName: "fk_pagos_empleado"
            columns: ["registrado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pagos_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pagos_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pagos_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pagos_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pagos_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      reparaciones: {
        Row: {
          actualizado_en: string
          creado_en: string
          descripcion_problema: string
          diagnostico: string | null
          estado: Database["public"]["Enums"]["estado_reparacion"]
          folio_id: string
          id: string
          origen: Database["public"]["Enums"]["origen_reparacion"]
          subfolio: string
          tipo_reparacion_id: string
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          descripcion_problema: string
          diagnostico?: string | null
          estado?: Database["public"]["Enums"]["estado_reparacion"]
          folio_id: string
          id?: string
          origen: Database["public"]["Enums"]["origen_reparacion"]
          subfolio: string
          tipo_reparacion_id: string
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          descripcion_problema?: string
          diagnostico?: string | null
          estado?: Database["public"]["Enums"]["estado_reparacion"]
          folio_id?: string
          id?: string
          origen?: Database["public"]["Enums"]["origen_reparacion"]
          subfolio?: string
          tipo_reparacion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_reparaciones_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_reparaciones_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_reparaciones_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_reparaciones_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_reparaciones_folio"
            columns: ["folio_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_reparaciones_tipo"
            columns: ["tipo_reparacion_id"]
            isOneToOne: false
            referencedRelation: "tipos_reparacion"
            referencedColumns: ["id"]
          },
        ]
      }
      seguridad_folios: {
        Row: {
          actualizado_en: string
          apple_contrasena_cifrada: string | null
          apple_id_cifrado: string | null
          apple_telefono_cifrado: string | null
          contrasena_dispositivo_cifrada: string | null
          creado_en: string
          folio_id: string
          google_contrasena_cifrada: string | null
          google_correo_cifrado: string | null
          google_telefono_cifrado: string | null
          id: string
          notas_acceso_cifradas: string | null
          patron_desbloqueo_cifrado: string | null
          pin_dispositivo_cifrado: string | null
          usa_biometria: boolean
        }
        Insert: {
          actualizado_en?: string
          apple_contrasena_cifrada?: string | null
          apple_id_cifrado?: string | null
          apple_telefono_cifrado?: string | null
          contrasena_dispositivo_cifrada?: string | null
          creado_en?: string
          folio_id: string
          google_contrasena_cifrada?: string | null
          google_correo_cifrado?: string | null
          google_telefono_cifrado?: string | null
          id?: string
          notas_acceso_cifradas?: string | null
          patron_desbloqueo_cifrado?: string | null
          pin_dispositivo_cifrado?: string | null
          usa_biometria?: boolean
        }
        Update: {
          actualizado_en?: string
          apple_contrasena_cifrada?: string | null
          apple_id_cifrado?: string | null
          apple_telefono_cifrado?: string | null
          contrasena_dispositivo_cifrada?: string | null
          creado_en?: string
          folio_id?: string
          google_contrasena_cifrada?: string | null
          google_correo_cifrado?: string | null
          google_telefono_cifrado?: string | null
          id?: string
          notas_acceso_cifradas?: string | null
          patron_desbloqueo_cifrado?: string | null
          pin_dispositivo_cifrado?: string | null
          usa_biometria?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "fk_seguridad_folios_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_seguridad_folios_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_seguridad_folios_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_seguridad_folios_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_seguridad_folios_folio"
            columns: ["folio_id"]
            isOneToOne: true
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      sucursales: {
        Row: {
          activo: boolean
          actualizado_en: string
          creado_en: string
          direccion: string
          id: string
          nombre: string
          pin_hash: string
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          direccion: string
          id?: string
          nombre: string
          pin_hash: string
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          direccion?: string
          id?: string
          nombre?: string
          pin_hash?: string
        }
        Relationships: []
      }
      tecnicos: {
        Row: {
          activo: boolean
          actualizado_en: string
          creado_en: string
          id: string
          nip_hash: string
          nombre_completo: string
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          id?: string
          nip_hash: string
          nombre_completo: string
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          id?: string
          nip_hash?: string
          nombre_completo?: string
        }
        Relationships: []
      }
      tipos_reparacion: {
        Row: {
          categoria_reparacion_id: string
          id: string
          nombre: string
          orden_visual: number
        }
        Insert: {
          categoria_reparacion_id: string
          id?: string
          nombre: string
          orden_visual: number
        }
        Update: {
          categoria_reparacion_id?: string
          id?: string
          nombre?: string
          orden_visual?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_tipos_reparacion_categoria"
            columns: ["categoria_reparacion_id"]
            isOneToOne: false
            referencedRelation: "categorias_reparacion"
            referencedColumns: ["id"]
          },
        ]
      }
      traslados: {
        Row: {
          direccion: Database["public"]["Enums"]["direccion_traslado"]
          enviado_en: string
          folio_id: string
          id: string
          recibido_en: string | null
          sucursal_id: string
        }
        Insert: {
          direccion: Database["public"]["Enums"]["direccion_traslado"]
          enviado_en?: string
          folio_id: string
          id?: string
          recibido_en?: string | null
          sucursal_id: string
        }
        Update: {
          direccion?: Database["public"]["Enums"]["direccion_traslado"]
          enviado_en?: string
          folio_id?: string
          id?: string
          recibido_en?: string | null
          sucursal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_traslados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_traslados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_entregas_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_traslados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_envio_taller_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_traslados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_recepcion_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
          {
            foreignKeyName: "fk_traslados_folio_sucursal"
            columns: ["folio_id", "sucursal_id"]
            isOneToOne: false
            referencedRelation: "folios_pendientes_regreso_sucursal_v1"
            referencedColumns: ["id", "sucursal_id"]
          },
        ]
      }
    }
    Views: {
      folios_entregas_sucursal_v1: {
        Row: {
          actualizado_en: string | null
          anticipo_centavos: number | null
          capacidad: string | null
          cliente_nombre: string | null
          cliente_telefono: string | null
          color: string | null
          creado_en: string | null
          descripcion_problema: string | null
          entregado_en: string | null
          entregado_por_empleado_id: string | null
          es_urgente: boolean | null
          estado_global:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          favor_centavos: number | null
          folio: string | null
          fuente_identificacion:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id: string | null
          imei: string | null
          liquidacion_centavos: number | null
          listo_desde: string | null
          marca: string | null
          modelo: string | null
          numero_modelo: string | null
          numero_serie: string | null
          observaciones_entrega: string | null
          pagado_centavos: number | null
          precios_confirmados: boolean | null
          producto_externo_id: string | null
          recibido_por_empleado_id: string | null
          saldo_centavos: number | null
          sucursal_id: string | null
          total_centavos: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_folios_empleado_entrega"
            columns: ["entregado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_empleado_recepcion"
            columns: ["recibido_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_sucursal"
            columns: ["sucursal_id"]
            isOneToOne: false
            referencedRelation: "sucursales"
            referencedColumns: ["id"]
          },
        ]
      }
      folios_pendientes_envio_taller_v1: {
        Row: {
          actualizado_en: string | null
          capacidad: string | null
          cliente_nombre: string | null
          cliente_telefono: string | null
          color: string | null
          creado_en: string | null
          descripcion_problema: string | null
          entregado_en: string | null
          entregado_por_empleado_id: string | null
          es_urgente: boolean | null
          estado_global:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          folio: string | null
          fuente_identificacion:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id: string | null
          imei: string | null
          marca: string | null
          modelo: string | null
          numero_modelo: string | null
          numero_serie: string | null
          observaciones_entrega: string | null
          producto_externo_id: string | null
          recibido_por_empleado_id: string | null
          sucursal_id: string | null
        }
        Insert: {
          actualizado_en?: string | null
          capacidad?: string | null
          cliente_nombre?: string | null
          cliente_telefono?: string | null
          color?: string | null
          creado_en?: string | null
          descripcion_problema?: string | null
          entregado_en?: string | null
          entregado_por_empleado_id?: string | null
          es_urgente?: boolean | null
          estado_global?:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          folio?: string | null
          fuente_identificacion?:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id?: string | null
          imei?: string | null
          marca?: string | null
          modelo?: string | null
          numero_modelo?: string | null
          numero_serie?: string | null
          observaciones_entrega?: string | null
          producto_externo_id?: string | null
          recibido_por_empleado_id?: string | null
          sucursal_id?: string | null
        }
        Update: {
          actualizado_en?: string | null
          capacidad?: string | null
          cliente_nombre?: string | null
          cliente_telefono?: string | null
          color?: string | null
          creado_en?: string | null
          descripcion_problema?: string | null
          entregado_en?: string | null
          entregado_por_empleado_id?: string | null
          es_urgente?: boolean | null
          estado_global?:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          folio?: string | null
          fuente_identificacion?:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id?: string | null
          imei?: string | null
          marca?: string | null
          modelo?: string | null
          numero_modelo?: string | null
          numero_serie?: string | null
          observaciones_entrega?: string | null
          producto_externo_id?: string | null
          recibido_por_empleado_id?: string | null
          sucursal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_folios_empleado_entrega"
            columns: ["entregado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_empleado_recepcion"
            columns: ["recibido_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_sucursal"
            columns: ["sucursal_id"]
            isOneToOne: false
            referencedRelation: "sucursales"
            referencedColumns: ["id"]
          },
        ]
      }
      folios_pendientes_recepcion_sucursal_v1: {
        Row: {
          actualizado_en: string | null
          capacidad: string | null
          cliente_nombre: string | null
          cliente_telefono: string | null
          color: string | null
          creado_en: string | null
          descripcion_problema: string | null
          entregado_en: string | null
          entregado_por_empleado_id: string | null
          es_urgente: boolean | null
          estado_global:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          folio: string | null
          fuente_identificacion:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id: string | null
          imei: string | null
          marca: string | null
          modelo: string | null
          numero_modelo: string | null
          numero_serie: string | null
          observaciones_entrega: string | null
          producto_externo_id: string | null
          recibido_por_empleado_id: string | null
          regreso_enviado_en: string | null
          sucursal_id: string | null
          traslado_regreso_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_folios_empleado_entrega"
            columns: ["entregado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_empleado_recepcion"
            columns: ["recibido_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_sucursal"
            columns: ["sucursal_id"]
            isOneToOne: false
            referencedRelation: "sucursales"
            referencedColumns: ["id"]
          },
        ]
      }
      folios_pendientes_regreso_sucursal_v1: {
        Row: {
          actualizado_en: string | null
          capacidad: string | null
          cliente_nombre: string | null
          cliente_telefono: string | null
          color: string | null
          creado_en: string | null
          descripcion_problema: string | null
          entregado_en: string | null
          entregado_por_empleado_id: string | null
          es_urgente: boolean | null
          estado_global:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          folio: string | null
          fuente_identificacion:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id: string | null
          imei: string | null
          marca: string | null
          modelo: string | null
          numero_modelo: string | null
          numero_serie: string | null
          observaciones_entrega: string | null
          producto_externo_id: string | null
          recibido_por_empleado_id: string | null
          sucursal_id: string | null
        }
        Insert: {
          actualizado_en?: string | null
          capacidad?: string | null
          cliente_nombre?: string | null
          cliente_telefono?: string | null
          color?: string | null
          creado_en?: string | null
          descripcion_problema?: string | null
          entregado_en?: string | null
          entregado_por_empleado_id?: string | null
          es_urgente?: boolean | null
          estado_global?:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          folio?: string | null
          fuente_identificacion?:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id?: string | null
          imei?: string | null
          marca?: string | null
          modelo?: string | null
          numero_modelo?: string | null
          numero_serie?: string | null
          observaciones_entrega?: string | null
          producto_externo_id?: string | null
          recibido_por_empleado_id?: string | null
          sucursal_id?: string | null
        }
        Update: {
          actualizado_en?: string | null
          capacidad?: string | null
          cliente_nombre?: string | null
          cliente_telefono?: string | null
          color?: string | null
          creado_en?: string | null
          descripcion_problema?: string | null
          entregado_en?: string | null
          entregado_por_empleado_id?: string | null
          es_urgente?: boolean | null
          estado_global?:
            | Database["public"]["Enums"]["estado_global_folio"]
            | null
          folio?: string | null
          fuente_identificacion?:
            | Database["public"]["Enums"]["fuente_identificacion"]
            | null
          id?: string | null
          imei?: string | null
          marca?: string | null
          modelo?: string | null
          numero_modelo?: string | null
          numero_serie?: string | null
          observaciones_entrega?: string | null
          producto_externo_id?: string | null
          recibido_por_empleado_id?: string | null
          sucursal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_folios_empleado_entrega"
            columns: ["entregado_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_empleado_recepcion"
            columns: ["recibido_por_empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_folios_sucursal"
            columns: ["sucursal_id"]
            isOneToOne: false
            referencedRelation: "sucursales"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      detalle_ganancia_v1: { Args: {p_reparacion:string}; Returns: Json }
      emitir_precios_comerciales_v1: { Args: { p_modelo: string; p_ia: boolean; p_trabajos: Json }; Returns: Json }
      consultar_ventas_v1: { Args: { p_ids: string[] }; Returns: Json }
      coincide_recepcion_v1: { Args: { p_id:string; p_sucursal:string; p_modelo:string; p_items:Json; p_pago:Json; p_ia:boolean }; Returns:boolean }
      motor_ganancias_activo_v1: { Args: Record<PropertyKey, never>; Returns: boolean }
      consultar_configuracion_ganancias_v1: { Args: { p_datos: Json }; Returns: Json }
      consultar_reglas_ganancias_v1: { Args: { p_datos: Json }; Returns: Json }
      simular_ganancia_v1: { Args: { p_datos: Json }; Returns: Json }
      guardar_regla_ganancia_v1: { Args: { p_datos: Json }; Returns: Json }
      cambiar_estado_regla_ganancia_v1: { Args: { p_datos: Json }; Returns: Json }
      activar_motor_ganancias_v1: { Args: { p_datos: Json }; Returns: Json }
      consultar_historial_ganancias_v1: { Args: { p_datos: Json }; Returns: Json }
      actualizar_reparacion_taller_v1: {
        Args: {
          p_datos: Json
          p_folio_id: string
          p_nip_hash: string
          p_operacion: string
          p_reparacion_id: string
          p_revision: string
        }
        Returns: Json
      }
      confirmar_envio_taller_v1: {
        Args: {
          p_folio_ids: string[]
          p_nip_hash: string
          p_sucursal_id: string
        }
        Returns: Json
      }
      confirmar_regreso_sucursal_v1: {
        Args: { p_folio_ids: string[]; p_nip_hash: string }
        Returns: Json
      }
      consultar_pendientes_cotizacion_ia_v1: {
        Args: { p_desde?: number; p_folio_id?: string; p_limite?: number }
        Returns: Json
      }
      cotizar_recepcion_ia_v1: {
        Args: {
          p_folio_id: string
          p_nip_hash: string
          p_reparaciones: Json
          p_revision: string
        }
        Returns: Json
      }
      crear_equipo_catalogo_admin_v1: {
        Args: {
          p_admin_id: string
          p_marca_id?: string
          p_marca_nombre?: string
          p_modelo_nombre: string
        }
        Returns: Json
      }
      crear_equipo_catalogo_v1: {
        Args: {
          p_marca_id?: string
          p_marca_nombre?: string
          p_modelo_nombre: string
          p_nip_hash: string
          p_sucursal_id: string
        }
        Returns: Json
      }
      crear_recepcion_ia_v1: {
        Args: {
          p_anticipo: Json
          p_cliente: Json
          p_empleado_id: string
          p_equipo: Json
          p_estado_fisico: Json
          p_estimado_en: string
          p_folio_id: string
          p_fotografias: Json
          p_reparaciones: Json
          p_seguridad: Json
          p_sucursal_id: string
        }
        Returns: Json
      }
      crear_recepcion_v1: {
        Args: {
          p_anticipo: Json
          p_cliente: Json
          p_cotizado_en: string
          p_empleado_id: string
          p_equipo: Json
          p_estado_fisico: Json
          p_folio_id: string
          p_fotografias: Json
          p_reparaciones: Json
          p_seguridad: Json
          p_sucursal_id: string
          p_tecnico_id: string
        }
        Returns: Json
      }
      entregar_equipo_cliente_v1: {
        Args: {
          p_confirmado: boolean
          p_folio_id: string
          p_nip_hash: string
          p_observaciones: string
          p_revision: Json
          p_sucursal_id: string
        }
        Returns: Json
      }
      recibir_equipo_sucursal_v1: {
        Args: {
          p_folio_id: string
          p_nip_hash: string
          p_sucursal_id: string
          p_traslado_id: string
        }
        Returns: Json
      }
      recibir_equipo_taller_v1: {
        Args: { p_folio_id: string; p_nip_hash: string; p_traslado_id: string }
        Returns: Json
      }
      registrar_liquidacion_folio_v1: {
        Args: {
          p_folio_id: string
          p_metodo_pago: string
          p_nip_hash: string
          p_revision: Json
          p_sucursal_id: string
        }
        Returns: Json
      }
      registrar_respuesta_cotizacion_v1: {
        Args: {
          p_accion_auditoria: string
          p_cotizacion_id: string
          p_folio_id: string
          p_nip_hash: string
          p_objetivo: string
          p_reparacion_id: string
          p_respuesta: string
          p_revision: Json
          p_sucursal_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      direccion_traslado: "sucursal_a_taller" | "taller_a_sucursal"
      estado_global_folio:
        | "en_sucursal"
        | "en_transito"
        | "en_reparacion"
        | "esperando_cliente"
        | "finalizado"
        | "listo_para_entregar"
        | "entregado"
      estado_reparacion:
        | "pendiente_cotizacion"
        | "esperando_cliente"
        | "autorizada"
        | "en_reparacion"
        | "rechazada_por_cliente"
        | "rechazada_por_tecnico"
        | "finalizada"
      estado_respuesta_cotizacion: "pendiente" | "autorizada" | "rechazada"
      fuente_identificacion: "manual" | "techspecs"
      metodo_pago: "efectivo" | "tarjeta" | "transferencia"
      nivel_confianza_ia: "baja" | "media" | "alta"
      origen_reparacion: "recepcion" | "tecnico"
      tipo_pago: "anticipo" | "liquidacion"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      direccion_traslado: ["sucursal_a_taller", "taller_a_sucursal"],
      estado_global_folio: [
        "en_sucursal",
        "en_transito",
        "en_reparacion",
        "esperando_cliente",
        "finalizado",
        "listo_para_entregar",
        "entregado",
      ],
      estado_reparacion: [
        "pendiente_cotizacion",
        "esperando_cliente",
        "autorizada",
        "en_reparacion",
        "rechazada_por_cliente",
        "rechazada_por_tecnico",
        "finalizada",
      ],
      estado_respuesta_cotizacion: ["pendiente", "autorizada", "rechazada"],
      fuente_identificacion: ["manual", "techspecs"],
      metodo_pago: ["efectivo", "tarjeta", "transferencia"],
      nivel_confianza_ia: ["baja", "media", "alta"],
      origen_reparacion: ["recepcion", "tecnico"],
      tipo_pago: ["anticipo", "liquidacion"],
    },
  },
} as const
