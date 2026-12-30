<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class StoreFuncionarioRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $funcionarioId = $this->route('funcionario')?->id;
        $funcionarioActual = $this->route('funcionario');
        $requierePassword = $this->boolean('puede_login_local')
            && (! $funcionarioActual || ! $funcionarioActual->puede_login_local);

        return [
            'nombre_completo' => ['required', 'string', 'max:150'],
            'ci' => [
                'required',
                'string',
                'max:20',
                'regex:/^[A-Z0-9]+$/',
                $funcionarioId
                    ? Rule::unique('funcionarios', 'ci')->ignore($funcionarioId)
                    : Rule::unique('funcionarios', 'ci'),
            ],
            'usuario' => [
                'required',
                'string',
                'max:100',
                'regex:/^[a-z0-9._-]+(@[a-z0-9.-]+\.[a-z]{2,})?$/',
                $funcionarioId
                    ? Rule::unique('funcionarios', 'usuario')->ignore($funcionarioId)
                    : Rule::unique('funcionarios', 'usuario'),
            ],
            'mamore_id' => ['nullable', 'string', 'max:100'],
            'puede_login_local' => ['nullable', 'boolean'],
            'password' => [
                $requierePassword ? 'required' : 'nullable',
                'string',
                'min:8',
                'confirmed',
                'regex:/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/',
            ],
            'rol_id' => ['required', 'uuid', 'exists:roles,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'nombre_completo.required' => 'El nombre completo es obligatorio.',
            'ci.required' => 'El CI es obligatorio.',
            'ci.unique' => 'Ya existe un funcionario con ese CI.',
            'ci.regex' => 'El CI solo permite letras mayúsculas y números.',
            'usuario.required' => 'El usuario es obligatorio.',
            'usuario.unique' => 'Ya existe un funcionario con ese usuario.',
            'usuario.regex' => 'El usuario debe ser en minúsculas (letras, números, punto, guión o correo institucional válido).',
            'mamore_id.max' => 'El ID de Mamoré no puede superar los 100 caracteres.',
            'puede_login_local.boolean' => 'El campo de login local debe ser verdadero o falso.',
            'password.required' => 'La contraseña es obligatoria para cuentas con login local.',
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'Las contraseñas no coinciden.',
            'password.regex' => 'La contraseña debe incluir al menos una minúscula, una mayúscula, un número y un símbolo.',
            'rol_id.required' => 'El rol es obligatorio.',
            'rol_id.exists' => 'El rol indicado no existe.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(
            response()->json([
                'message' => 'Datos inválidos',
                'errors' => $validator->errors(),
            ], 422)
        );
    }
}
