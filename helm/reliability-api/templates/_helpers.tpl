{{- define "reliability-api.name" -}}reliability-api{{- end }}
{{- define "reliability-api.fullname" -}}{{ .Release.Name }}-reliability-api{{- end }}
{{- define "reliability-api.labels" -}}
app.kubernetes.io/name: {{ include "reliability-api.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
{{- define "reliability-api.selectorLabels" -}}
app.kubernetes.io/name: {{ include "reliability-api.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
{{- define "reliability-api.serviceAccountName" -}}{{ default (include "reliability-api.fullname" .) .Values.serviceAccount.name }}{{- end }}
{{- define "reliability-api.image" -}}{{ .Values.image.repository }}{{ if .Values.image.digest }}@{{ .Values.image.digest }}{{ else }}:{{ .Values.image.tag }}{{ end }}{{- end }}
